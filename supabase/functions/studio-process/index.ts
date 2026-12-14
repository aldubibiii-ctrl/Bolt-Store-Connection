import { corsHeaders } from './cors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

interface Body {
  action: 'process' | 'test-connection' | 'test-image';
  imageUrl?: string;
  imageBase64?: string;
  mode?: 'sandbox' | 'production';
  outputSize?: string;
}

const OUTPUT_SIZE_PATTERN = /^(auto|\d+x\d+|originalImage|croppedSubject)$/;
const DEFAULT_OUTPUT_SIZE = '1200x1200';

function resolveOutputSize(requested?: string): string {
  const raw = (requested ?? DEFAULT_OUTPUT_SIZE).trim().replace(/\s+/g, '');
  const value = raw.toLowerCase() === 'originalimage'
    ? 'originalImage'
    : raw.toLowerCase() === 'croppedsubject'
      ? 'croppedSubject'
      : raw.toLowerCase() === 'auto'
        ? 'auto'
        : raw;
  if (!OUTPUT_SIZE_PATTERN.test(value)) {
    throw new Error(`قيمة outputSize غير صالحة: "${requested}". القيم المقبولة: auto، WxH (مثل 1200x1200)، originalImage، croppedSubject`);
  }
  return value;
}

function fail(message: string, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function getProvider(supabase: ReturnType<typeof createClient>) {
  const { data, error } = await supabase
    .from('studio_provider')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw new Error('provider lookup failed: ' + error.message);
  if (!data) throw new Error('provider not configured');
  return data;
}

function resetPeriodsIfNeeded(provider: Record<string, unknown>) {
  const month = new Date().toISOString().slice(0, 7);
  const day = new Date().toISOString().slice(0, 10);
  const updates: Record<string, unknown> = {};
  if (provider.period_month !== month) {
    updates.period_month = month;
    updates.used_month = 0;
  }
  if (provider.period_day !== day) {
    updates.period_day = day;
    updates.used_day = 0;
  }
  return { month, day, updates };
}

async function checkQuota(supabase: ReturnType<typeof createClient>, provider: Record<string, unknown>) {
  const { month, day, updates } = resetPeriodsIfNeeded(provider);
  if (Object.keys(updates).length > 0) {
    await supabase.from('studio_provider').update(updates).eq('id', 1);
  }
  const usedMonth = updates.period_month ? 0 : (provider.used_month as number);
  const usedDay = updates.period_day ? 0 : (provider.used_day as number);
  const monthlyLimit = provider.monthly_limit as number | null;
  const dailyLimit = provider.daily_limit as number | null;
  if (monthlyLimit != null && usedMonth >= monthlyLimit) {
    throw new Error(`تم بلوغ الحد الشهري (${monthlyLimit}). أوقف المعالجة الخارجية أو ارفع الحد.`);
  }
  if (dailyLimit != null && usedDay >= dailyLimit) {
    throw new Error(`تم بلوغ الحد اليومي (${dailyLimit}). أوقف المعالجة الخارجية أو ارفع الحد.`);
  }
}

async function callPhotoroom(apiKey: string, base64: string, outputSize: string): Promise<string> {
  const endpoint = 'https://image-api.photoroom.com/v2/edit';
  const size = resolveOutputSize(outputSize);
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const form = new FormData();
  form.append('imageFile', new Blob([bytes], { type: 'image/png' }), 'image.png');
  form.append('outputSize', size);
  form.append('padding', '8%');
  form.append('referenceBox', 'subjectBox');
  form.append('background.color', '#FFFFFF');
  form.append('shadow.enabled', 'true');
  form.append('shadow.intensity', '40');

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, Accept: 'image/png, image/webp' },
      body: form,
    });
  } catch (netErr) {
    throw new Error(`فشل الاتصال بـ Photoroom (${endpoint}): ${netErr instanceof Error ? netErr.message : 'network error'} — مرحلة: إرسال الطلب`);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const detail = `[HTTP ${res.status}] ${endpoint} — مرحلة: استجابة المزود — ${text.slice(0, 300)}`;
    if (res.status === 402 || res.status === 429) {
      throw new Error(`حد الاستخدام بلغ حده. ${detail}`);
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(`مفتاح API غير صالح أو منتهي الصلاحية. ${detail}`);
    }
    throw new Error(`Photoroom API error: ${detail}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    const text = await res.text().catch(() => '');
    throw new Error(`Photoroom API error: [HTTP ${res.status}] ${endpoint} — مرحلة: التحقق من النتيجة — النتيجة ليست صورة (${contentType}): ${text.slice(0, 200)}`);
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) {
    binary += String.fromCharCode(...buf.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

async function fetchAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('فشل تحميل الصورة المصدر (' + res.status + ')');
  const buf = new Uint8Array(await res.arrayBuffer());
  let binary = '';
  for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
  return btoa(binary);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return fail('غير مصرح', 401);

    const { data: isAdminData, error: rpcErr } = await supabase.rpc('is_admin');
    if (rpcErr || isAdminData !== true) return fail('غير مصرح', 403);

    const body = (await req.json()) as Body;

    if (body.action === 'test-connection') {
      // Probe key validity without spending a paid operation: hit the endpoint with an
      // empty multipart body — Photoroom answers 401/403 for invalid keys before any
      // billing occurs, and 400 for valid keys (missing imageFile).
      const provider = await getProvider(supabase);
      if (!provider.api_key) {
        return new Response(JSON.stringify({ ok: false, error: 'لا يوجد مفتاح API محفوظ' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const probe = await fetch('https://image-api.photoroom.com/v2/edit', {
        method: 'POST',
        headers: { 'x-api-key': provider.api_key },
        body: new FormData(),
      });
      const ok = probe.status !== 401 && probe.status !== 403;
      const detail = ok
        ? null
        : `فشل التحقق من المفتاح: [HTTP ${probe.status}] ${await probe.text().catch(() => '').slice(0, 200)}`;
      await supabase
        .from('studio_provider')
        .update({ last_success_at: ok ? new Date().toISOString() : null, last_error: detail })
        .eq('id', 1);
      return new Response(JSON.stringify({
        ok,
        mode: provider.mode,
        error: detail,
        note: ok
          ? 'المفتاح صالح. لاختبار معالجة صورة فعلية استخدم زر «اختبار صورة».'
          : undefined,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // process / test-image both run a real Photoroom call
    const provider = await getProvider(supabase);
    if (!provider.enabled) return fail('المعالجة الخارجية موقوفة حالياً');
    if (!provider.api_key) return fail('لا يوجد مفتاح API. أدخله في إعدادات المزود.');
    await checkQuota(supabase, provider);

    const base64 = body.imageBase64
      ? body.imageBase64
      : body.imageUrl
        ? await fetchAsBase64(body.imageUrl)
        : null;
    if (!base64) return fail('لا توجد صورة للمعالجة');

    const resultBase64 = await callPhotoroom(provider.api_key, base64, resolveOutputSize(body.outputSize));

    await supabase
      .from('studio_provider')
      .update({
        used_month: (provider.used_month as number) + 1,
        used_day: (provider.used_day as number) + 1,
        last_success_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('id', 1);

    return new Response(JSON.stringify({ ok: true, resultBase64, mode: provider.mode }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطأ غير معروف';
    try {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      await supabase.from('studio_provider').update({ last_error: message }).eq('id', 1);
    } catch {
      // ignore secondary failure
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
