import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import {
  processStudioImage, getProvider, testProviderConnection, prepareImage, suggestCrop,
  OUTPUT_TEMPLATE_OPTIONS, DEFAULT_TEMPLATE,
  type StudioBackground, type EnhanceLevel, type ProviderRow,
  type OutputSizeTemplate, type ImageAnalysis,
} from '@/lib/studio';
import type { Product } from '@/lib/types';
import { BRAND_LOGO_URL } from '@/lib/brand';
import {
  UploadCloud, Wand2, Loader2, CheckCircle2, XCircle, RefreshCcw,
  Download, CheckCheck, SquareCheck, Sparkles, Plug, FlaskConical, Ban,
  Crop, AlertTriangle, Layers, Camera,
} from 'lucide-react';

type JobStatus = 'pending' | 'processing' | 'done' | 'failed';

interface Job {
  id: string;
  dbId?: string;
  file: File;
  productId: string | null;
  status: JobStatus;
  processedUrl?: string;
  originalUrl: string;
  error?: string;
  score?: number;
  flags?: string[];
  provider?: string;
  mode?: string;
  analysis?: ImageAnalysis;
  stages?: { original: string; cropped?: string; enhanced?: string; background?: string; final?: string };
  cropRegion?: { x: number; y: number; w: number; h: number } | null;
  outputSize?: OutputSizeTemplate;
  activeStage?: number;
}

interface DbRow {
  id: string;
  product_id: string | null;
  original_path: string;
  processed_url: string | null;
  status: JobStatus;
  error: string | null;
  last_error: string | null;
  quality_score: number | null;
  quality_flags: { flags?: string[] } | null;
  processed_by: string | null;
  provider: string | null;
  mode: string | null;
  attempts: number;
  created_at: string;
  approved_at: string | null;
}

const BACKGROUNDS: { value: StudioBackground; ar: string }[] = [
  { value: 'white', ar: 'أبيض استوديو' },
  { value: 'silver', ar: 'رمادي فضي' },
  { value: 'gradient', ar: 'رمادي متدرج' },
  { value: 'navy', ar: 'كحلي فاخر' },
  { value: 'white-shadow', ar: 'أبيض مع ظل' },
];

const ENHANCE: { value: EnhanceLevel; ar: string }[] = [
  { value: 'none', ar: 'بدون' },
  { value: 'standard', ar: 'عادي' },
  { value: 'high', ar: 'قوي' },
];

export default function AdminStudio() {
  const { lang } = useApp();
  const settings = useSettings();
  const ar = lang === 'ar';

  const [products, setProducts] = useState<Product[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [history, setHistory] = useState<DbRow[]>([]);
  const [provider, setProvider] = useState<ProviderRow | null>(null);
  const [background, setBackground] = useState<StudioBackground>('white');
  const [enhance, setEnhance] = useState<EnhanceLevel>('standard');
  const [wmSize, setWmSize] = useState(18);
  const [wmOpacity, setWmOpacity] = useState(35);
  const [wmPosition, setWmPosition] = useState('bottom-left');
  const [useExternal, setUseExternal] = useState(true);
  const [outputSize, setOutputSize] = useState<OutputSizeTemplate>(DEFAULT_TEMPLATE);
  const [running, setRunning] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; error?: string; mode?: string } | null>(null);
  const [savingKey, setSavingKey] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newMode, setNewMode] = useState<'sandbox' | 'production'>('sandbox');
  const stopRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [defaultProduct, setDefaultProduct] = useState('');

  const loadProvider = () => { getProvider().then(setProvider); };
  const loadHistory = () => {
    supabase.from('studio_images').select('*').order('created_at', { ascending: false }).limit(30)
      .then(({ data }) => setHistory((data as unknown as DbRow[]) || []));
  };

  useEffect(() => {
    supabase.from('products').select('id, name_ar, sku, images').eq('status', 'published').order('created_at', { ascending: false }).limit(500)
      .then(({ data }) => setProducts((data as unknown as Product[]) || []));
    loadProvider();
    loadHistory();
  }, []);

  const addFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    const newJobs: Job[] = list.map((file) => ({
      id: file.name + file.size + Math.random().toString(36).slice(2, 6),
      file,
      productId: defaultProduct || null,
      status: 'pending' as JobStatus,
      originalUrl: URL.createObjectURL(file),
      outputSize,
      activeStage: 0,
    }));
    setJobs((prev) => [...newJobs, ...prev]);
    for (const job of newJobs) {
      prepareImage(job.file)
        .then((prepared) => {
          setJobs((prev) => prev.map((j) => {
            if (j.id !== job.id) return j;
            const suggested = suggestCrop(prepared.analysis);
            return { ...j, analysis: prepared.analysis, cropRegion: suggested };
          }));
        })
        .catch(() => undefined);
    }
  }, [defaultProduct, outputSize]);

  const saveKey = async () => {
    if (!newKey.trim() && newMode === (provider?.mode || 'sandbox')) return;
    setSavingKey(true);
    const payload: Record<string, unknown> = { mode: newMode };
    if (newKey.trim()) payload.api_key = newKey.trim();
    await supabase.from('studio_provider').update(payload).eq('id', 1);
    setNewKey('');
    loadProvider();
    setSavingKey(false);
  };

  const toggleEnabled = async () => {
    if (!provider) return;
    await supabase.from('studio_provider').update({ enabled: !provider.enabled }).eq('id', 1);
    loadProvider();
  };

  const runTest = async () => {
    setTestingConn(true);
    setConnResult(null);
    const result = await testProviderConnection();
    setConnResult(result);
    setTestingConn(false);
    loadProvider();
  };

  const processAll = async () => {
    setRunning(true);
    stopRef.current = false;
    const { data: sessionData } = await supabase.auth.getSession();
    const email = sessionData.session?.user.email || '';
    for (const job of jobs.filter((j) => j.status === 'pending' || j.status === 'failed')) {
      if (stopRef.current) break;
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'processing', error: undefined } : j)));
      try {
        const result = await processStudioImage(
          job.file,
          {
            background,
            enhanceLevel: enhance,
            useExternal,
            outputSize: job.outputSize || outputSize,
            cropRegion: job.cropRegion || null,
            watermark: { enabled: true, opacity: wmOpacity / 100, size_percent: wmSize, position: wmPosition as 'bottom-left' },
          },
          settings.logo_url || BRAND_LOGO_URL
        );
        const fileName = `studio/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const origName = `originals/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${job.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error: origErr } = await supabase.storage.from('studio-original').upload(origName, job.file, { contentType: job.file.type });
        if (origErr) throw origErr;
        const { error: upErr } = await supabase.storage.from('studio').upload(fileName, result.blob, { contentType: 'image/jpeg' });
        if (upErr) throw upErr;
        const { data: urlData } = supabase.storage.from('studio').getPublicUrl(fileName);
        setJobs((prev) => prev.map((j) => (j.id === job.id
          ? { ...j, status: 'done', processedUrl: urlData.publicUrl, score: result.qualityScore, flags: result.qualityFlags, provider: result.provider, mode: result.mode, stages: result.stages, analysis: result.analysis, activeStage: (result.stages.final ? 4 : 3) }
          : j)));
        const { data: savedImage, error: saveImageError } = await supabase.from('studio_images').insert({
          product_id: job.productId,
          original_path: origName,
          processed_path: fileName,
          processed_url: urlData.publicUrl,
          status: 'done',
          background,
          enhance_level: enhance,
          watermark_size: wmSize,
          watermark_opacity: wmOpacity / 100,
          watermark_position: wmPosition,
          use_external_ai: useExternal,
          provider: result.provider,
          mode: result.mode,
          quality_score: result.qualityScore,
          quality_flags: { flags: result.qualityFlags },
          processed_by: email,
          last_success_at: new Date().toISOString(),
          is_screenshot: result.analysis.isScreenshot,
          multi_product: result.analysis.multiProduct,
          crop_region: job.cropRegion || null,
          detection: {
            width: result.analysis.width,
            height: result.analysis.height,
            format: result.analysis.format,
            megapixels: result.analysis.megapixels,
            regions: result.analysis.regions,
            screenshot_reason: result.analysis.screenshotReason,
          },
          output_size: job.outputSize || outputSize,
        }).select('id').maybeSingle();
        if (saveImageError) throw saveImageError;
        if (savedImage?.id) {
          setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, dbId: String(savedImage.id) } : j)));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'failed', error: msg } : j)));
      }
    }
    setRunning(false);
    loadHistory();
    loadProvider();
  };

  const approve = async (job: Job) => {
    if (!job.processedUrl) return;
    if (job.productId) {
      const p = products.find((x) => x.id === job.productId);
      if (p) {
        await supabase.from('products').update({ images: [job.processedUrl, ...(p.images || [])] }).eq('id', p.id);
      }
    }
    if (job.dbId) {
      const { error } = await supabase.from('studio_images').update({ approved_at: new Date().toISOString() }).eq('id', job.dbId);
      if (error) throw error;
    }
    setJobs((prev) => prev.filter((j) => j.id !== job.id));
    loadHistory();
  };

  const approveAll = async () => {
    for (const job of jobs.filter((j) => j.status === 'done')) await approve(job);
  };

  const totals = {
    total: jobs.length,
    pending: jobs.filter((j) => j.status === 'pending').length,
    done: jobs.filter((j) => j.status === 'done').length,
    failed: jobs.filter((j) => j.status === 'failed').length,
  };
  const pct = totals.total ? Math.round(((totals.done + totals.failed) / totals.total) * 100) : 0;
  const quotaPct = provider
    ? provider.monthly_limit ? Math.min(100, Math.round((provider.used_month / provider.monthly_limit) * 100)) : null
    : null;
  const label = ar
    ? 'استوديو الأزرق الذكي للصور — ارفع صور المنتج وسيتم تحسينها وإضافة الشعار تلقائياً'
    : "AL'AZRAQ AI Product Studio — upload product images for automatic enhancement + watermark";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Sparkles size={24} className="text-gold-400" />
        <div>
          <h1 className="text-lg font-extrabold text-white">AI Product Studio</h1>
          <p className="text-xs text-silver-400">{ar ? 'استوديو الأزرق الذكي للصور' : "AL'AZRAQ Smart Image Studio"}</p>
        </div>
      </div>
      <div className="card-dark p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold text-white">{ar ? 'إعدادات مزود الذكاء الاصطناعي' : 'AI Provider Settings'}</h2>
          {provider && (
            <button onClick={toggleEnabled} className={`btn-outline !py-1.5 !text-xs ${provider.enabled ? '!border-emerald-500/50 !text-emerald-400' : '!border-red-500/50 !text-red-400'}`}>
              {provider.enabled ? <><CheckCircle2 size={13} /> {ar ? 'المعالجة الخارجية مفعّلة' : 'External AI on'}</> : <><Ban size={13} /> {ar ? 'المعالجة الخارجية موقوفة' : 'External AI off'}</>}
            </button>
          )}
        </div>
        {provider ? (
          <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-navy-700/60 bg-navy-900/50 p-3">
              <p className="font-bold text-silver-300">{ar ? 'المزود' : 'Provider'}</p>
              <p className="mt-1 text-sm font-extrabold text-white">{provider.label}</p>
              <p className="mt-0.5 text-silver-500">{ar ? 'المحرك' : 'Engine'}: {provider.provider}</p>
            </div>
            <div className="rounded-lg border border-navy-700/60 bg-navy-900/50 p-3">
              <p className="font-bold text-silver-300">{ar ? 'الوضع' : 'Mode'}</p>
              <p className={`mt-1 text-sm font-extrabold ${provider.mode === 'production' ? 'text-emerald-400' : 'text-gold-400'}`}>
                {provider.mode === 'production' ? (ar ? 'إنتاج' : 'Production') : (ar ? 'تجربة (Sandbox)' : 'Sandbox')}
              </p>
              <p className="mt-0.5 text-silver-500">{provider.has_key ? (ar ? 'المفتاح محفوظ ✓' : 'API key saved ✓') : (ar ? 'لا يوجد مفتاح' : 'No key')}</p>
            </div>
            <div className="rounded-lg border border-navy-700/60 bg-navy-900/50 p-3">
              <p className="font-bold text-silver-300">{ar ? 'الاستهلاك' : 'Usage'}</p>
              <p className="mt-1 text-sm font-extrabold text-white">{provider.used_month}{provider.monthly_limit ? ` / ${provider.monthly_limit}` : ''} <span className="text-[10px] font-normal text-silver-500">{ar ? 'شهري' : 'month'}</span></p>
              <p className="text-silver-500">{provider.used_day}{provider.daily_limit ? ` / ${provider.daily_limit}` : ''} <span className="text-[10px]">{ar ? 'يومي' : 'day'}</span></p>
              {quotaPct != null && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-navy-800">
                  <div className={`h-full rounded-full ${quotaPct >= 80 ? 'bg-red-500' : 'bg-gold-500'}`} style={{ width: quotaPct + '%' }} />
                </div>
              )}
              {quotaPct != null && quotaPct >= 80 && <p className="mt-1 font-bold text-red-400">{ar ? 'تنبيه: اقتراب بلوغ الحد' : 'Warning: nearing limit'}</p>}
            </div>
            <div className="rounded-lg border border-navy-700/60 bg-navy-900/50 p-3">
              <p className="font-bold text-silver-300">{ar ? 'آخر حالة' : 'Last status'}</p>
              {provider.last_error && <p className="mt-1 text-[11px] font-bold text-red-400">{provider.last_error}</p>}
              <p className="mt-1 text-[11px] text-silver-500">
                {provider.last_success_at
                  ? (ar ? `آخر نجاح: ${new Date(provider.last_success_at).toLocaleString('ar')}` : `Last success: ${new Date(provider.last_success_at).toLocaleString()}`)
                  : (ar ? 'لا يوجد نجاح مسجل بعد' : 'No recorded success yet')}
              </p>
            </div>
          </div>
        ) : <p className="text-xs text-silver-500">{ar ? 'جارٍ تحميل إعدادات المزود...' : 'Loading provider settings...'}</p>}
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-navy-700/60 pt-4">
          <div>
            <label className="label-emp">{ar ? 'الوضع' : 'Mode'}</label>
            <select className="input-emp !py-2" value={newMode} onChange={(e) => setNewMode(e.target.value as 'sandbox' | 'production')}>
              <option value="sandbox">{ar ? 'تجربة Sandbox' : 'Sandbox'}</option>
              <option value="production">{ar ? 'إنتاج Production' : 'Production'}</option>
            </select>
          </div>
          <div className="min-w-64 flex-1">
            <label className="label-emp">{ar ? 'مفتاح API جديد (اختياري — يُحفظ مشفراً على الخادم)' : 'New API key (optional — stored server-side)'}</label>
            <input dir="ltr" type="password" className="input-emp !py-2" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="sk_pr_..." />
          </div>
          <button onClick={saveKey} disabled={savingKey} className="btn-gold !py-2 !text-xs">{savingKey && <Loader2 size={13} className="animate-spin" />}{ar ? 'حفظ' : 'Save'}</button>
          <button onClick={runTest} disabled={testingConn} className="btn-dark !py-2 !text-xs">{testingConn ? <Loader2 size={13} className="animate-spin" /> : <Plug size={13} />}{ar ? 'اختبار الاتصال' : 'Test connection'}</button>
        </div>
        {connResult && <p className={`mt-3 text-xs font-bold ${connResult.ok ? 'text-emerald-400' : 'text-red-400'}`}>{connResult.ok ? (ar ? `الاتصال ناجح (${connResult.mode === 'production' ? 'إنتاج' : 'تجربة'})` : `Connection OK (${connResult.mode})`) : connResult.error || (ar ? 'فشل الاتصال' : 'Connection failed')}</p>}
      </div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
        className={`rounded-xl border-2 border-dashed p-10 text-center transition ${dragOver ? 'border-gold-500 bg-gold-500/5' : 'border-navy-700 bg-navy-900/50'}`}
      >
        <UploadCloud size={40} className="mx-auto mb-3 text-gold-400" />
        <p className="text-sm font-bold text-white">{label}</p>
        <p className="mt-1 text-xs text-silver-400">{ar ? 'اسحب الصور هنا أو اخترها — يدعم عدة صور دفعة واحدة' : 'Drag images here or browse — multiple upload supported'}</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
        <button onClick={() => fileRef.current?.click()} className="btn-gold mt-4">{ar ? 'اختر الصور' : 'Browse Images'}</button>
      </div>
      <div className="card-dark p-5">
        <h2 className="mb-4 text-sm font-extrabold text-white">{ar ? 'إعدادات المعالجة' : 'Processing Settings'}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div><label className="label-emp">{ar ? 'الخلفية' : 'Background'}</label><select className="input-emp" value={background} onChange={(e) => setBackground(e.target.value as StudioBackground)}>{BACKGROUNDS.map((b) => <option key={b.value} value={b.value}>{b.ar}</option>)}</select></div>
          <div><label className="label-emp">{ar ? 'مستوى التحسين' : 'Enhancement'}</label><select className="input-emp" value={enhance} onChange={(e) => setEnhance(e.target.value as EnhanceLevel)}>{ENHANCE.map((b) => <option key={b.value} value={b.value}>{b.ar}</option>)}</select></div>
          <div><label className="label-emp">{ar ? 'حجم الشعار %' : 'Logo size %'}</label><input type="number" min={5} max={40} className="input-emp" value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} /></div>
          <div><label className="label-emp">{ar ? 'شفافية الشعار %' : 'Logo opacity %'}</label><input type="number" min={5} max={100} className="input-emp" value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} /></div>
          <div><label className="label-emp">{ar ? 'موضع الشعار' : 'Logo position'}</label><select className="input-emp" value={wmPosition} onChange={(e) => setWmPosition(e.target.value)}><option value="bottom-left">أسفل اليسار</option><option value="bottom-right">أسفل اليمين</option><option value="top-left">أعلى اليسار</option><option value="top-right">أعلى اليمين</option><option value="center">الوسط</option></select></div>
          <div><label className="label-emp">{ar ? 'المحرك' : 'Engine'}</label><select className="input-emp" value={useExternal ? 'ai' : 'local'} onChange={(e) => setUseExternal(e.target.value === 'ai')}><option value="ai">{ar ? 'Photoroom AI (خارجي)' : 'Photoroom AI (external)'}</option><option value="local">{ar ? 'محلي (بدون AI)' : 'Local (no AI)'}</option></select></div>
          <div><label className="label-emp">{ar ? 'مقاس الإخراج' : 'Output size'}</label><select className="input-emp" value={outputSize} onChange={(e) => setOutputSize(e.target.value as OutputSizeTemplate)}>{OUTPUT_TEMPLATE_OPTIONS.map((s) => <option key={s} value={s}>{s === 'original' ? (ar ? 'الأصل' : 'Original') : s}</option>)}</select></div>
        </div>
        <div className="mt-4"><label className="label-emp">{ar ? 'ربط الصور بمنتج (اختياري)' : 'Link images to product (optional)'}</label><select className="input-emp" value={defaultProduct} onChange={(e) => setDefaultProduct(e.target.value)}><option value="">{ar ? '— بدون ربط —' : '— No link —'}</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name_ar}{p.sku ? ` — ${p.sku}` : ''}</option>)}</select></div>
      </div>
      {jobs.length > 0 && (
        <div className="card-dark p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4 text-xs font-bold text-silver-300">
              <span>{ar ? 'الإجمالي' : 'Total'}: {totals.total}</span><span className="text-gold-400">{ar ? 'قيد الانتظار' : 'Pending'}: {totals.pending}</span><span className="text-emerald-400">{ar ? 'مكتملة' : 'Done'}: {totals.done}</span>{totals.failed > 0 && <span className="text-red-400">{ar ? 'فاشلة' : 'Failed'}: {totals.failed}</span>}<span>{ar ? 'الإنجاز' : 'Progress'}: {pct}%</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {!running ? <button onClick={processAll} className="btn-gold !py-2 !text-xs"><Wand2 size={14} /> {ar ? 'بدء المعالجة' : 'Process All'}</button> : <button onClick={() => { stopRef.current = true; }} className="btn-outline !py-2 !text-xs !text-red-400 !border-red-500/40">{ar ? 'إيقاف' : 'Stop'}</button>}
              {totals.done > 0 && <button onClick={approveAll} className="btn-gold !py-2 !text-xs"><CheckCheck size={14} /> {ar ? 'اعتماد الكل' : 'Approve All'}</button>}
            </div>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-navy-800"><div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all" style={{ width: pct + '%' }} /></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <div key={job.id} className="rounded-xl border border-navy-700/70 bg-navy-900/60 p-3">
                <div className="mb-2 grid grid-cols-2 gap-2">
                  <div><p className="mb-1 text-[10px] font-bold text-silver-400">{ar ? 'الأصل' : 'Before'}</p><img src={job.originalUrl} alt="before" className="aspect-square w-full rounded-lg object-cover" /></div>
                  <div><p className="mb-1 text-[10px] font-bold text-gold-400">{ar ? 'بعد' : 'After'}</p>{job.processedUrl ? <img src={job.processedUrl} alt="after" className="aspect-square w-full rounded-lg object-cover" /> : <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-navy-800">{job.status === 'processing' && <Loader2 size={20} className="animate-spin text-gold-400" />}{job.status === 'pending' && <span className="text-[10px] text-silver-500">{ar ? 'بالانتظار' : 'Waiting'}</span>}{job.status === 'failed' && <XCircle size={20} className="text-red-400" />}</div>}</div>
                </div>
                {job.analysis && (job.analysis.isScreenshot || job.analysis.multiProduct || job.analysis.warnings.length > 0) && <div className="mt-2 space-y-1 rounded-lg border border-gold-500/25 bg-gold-500/5 p-2"><p className="flex items-center gap-1 text-[10px] font-bold text-gold-300"><Camera size={11} /> {ar ? 'تحليل الصورة' : 'Image analysis'} — {job.analysis.width}×{job.analysis.height}</p>{job.analysis.isScreenshot && <p className="text-[10px] text-gold-300">{ar ? 'يبدو أنها لقطة شاشة (تم اقتراح قص تلقائي للأشرطة) — عدّل منطقة القص أدناه إن لزم' : 'Looks like a screenshot (auto crop suggested) — adjust below if needed'}</p>}{job.analysis.multiProduct && <p className="flex items-center gap-1 text-[10px] text-gold-300"><Layers size={11} /> {ar ? `تم رصد ${job.analysis.regions.length} مناطق مرشحة — حدّد المنتج المطلوب بالقص` : `${job.analysis.regions.length} candidate regions — crop the wanted product`}</p>}{job.analysis.warnings.map((w, i) => <p key={i} className="flex items-start gap-1 text-[10px] text-silver-400"><AlertTriangle size={10} className="mt-0.5 shrink-0" /> {w}</p>)}</div>}
                <CropAdjuster job={job} ar={ar} onChange={(crop) => setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, cropRegion: crop } : j)))} />
                {job.stages && <div className="mt-2"><div className="mb-1 flex gap-1">{STAGE_LABELS.map((s, i) => <button key={s.key} onClick={() => setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, activeStage: i } : j)))} className={`flex-1 rounded px-1 py-0.5 text-[9px] font-bold transition ${job.activeStage === i ? 'bg-gold-500 text-navy-900' : 'bg-navy-800 text-silver-400 hover:text-silver-200'}`}>{ar ? s.ar : s.en}</button>)}</div><StagePreview job={job} /></div>}
                {job.score != null && <p className="text-[11px] font-bold text-silver-300">{ar ? 'تقييم الجودة' : 'Quality'}: <span className={job.score >= 60 ? 'text-emerald-400' : 'text-gold-400'}>{job.score}%</span>{job.provider && <span className="ms-2 text-silver-500">({job.provider}{job.mode === 'sandbox' ? ' — sandbox' : job.mode === 'production' ? ' — production' : ''})</span>}</p>}
                {job.flags && job.flags.length > 0 && <ul className="mt-1 list-disc space-y-0.5 ps-4 text-[10px] leading-4 text-gold-300">{job.flags.map((f, i) => <li key={i}>{f}</li>)}</ul>}
                {job.error && <p className="mt-1 text-[11px] font-bold text-red-400">{job.error}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {job.status === 'done' && <button onClick={() => approve(job)} className="btn-gold flex-1 !px-2 !py-1.5 !text-[11px]"><SquareCheck size={12} /> {ar ? 'اعتماد وربط' : 'Approve'}</button>}
                  {(job.status === 'failed' || job.status === 'done') && <button onClick={() => setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'pending', processedUrl: undefined, error: undefined } : j)))} className="btn-dark flex-1 !px-2 !py-1.5 !text-[11px]"><RefreshCcw size={12} /> {ar ? 'إعادة' : 'Retry'}</button>}
                  {job.processedUrl && <a href={job.processedUrl} download target="_blank" rel="noreferrer" className="btn-dark !px-2 !py-1.5 !text-[11px]"><Download size={12} /> {ar ? 'تنزيل' : 'Download'}</a>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="card-dark p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-white">{ar ? 'سجل المعالجات' : 'Processing History'}{provider && <span className="text-[10px] font-normal text-silver-500">({ar ? 'المزود' : 'Provider'}: {provider.label} — {provider.mode === 'production' ? (ar ? 'إنتاج' : 'production') : (ar ? 'تجربة' : 'sandbox')})</span>}</h2>
        {history.length === 0 ? <p className="text-xs text-silver-500">{ar ? 'لا يوجد سجل بعد' : 'No history yet'}</p> : <div className="space-y-2">{history.map((h) => <div key={h.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-navy-700/60 bg-navy-900/50 p-2.5">{h.processed_url && <img src={h.processed_url} alt="" className="h-12 w-12 rounded-lg object-cover" />}<div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{h.processed_url?.split('/').pop() || h.original_path.split('/').pop()}</p><p className="text-[10px] text-silver-500">{h.status === 'done' ? (ar ? 'مكتملة' : 'Done') : ar ? 'فاشلة' : 'Failed'}{h.quality_score != null && ` — ${ar ? 'الجودة' : 'Quality'}: ${h.quality_score}%`}{h.provider && ` — ${h.provider}${h.mode ? ` (${h.mode})` : ''}`}{h.approved_at && (ar ? ' — معتمدة ✓' : ' — approved')}{(h.last_error || h.error) && ` — ${h.last_error || h.error}`}</p></div>{h.status === 'done' && <CheckCircle2 size={16} className="text-emerald-400" />}</div>)}</div>}
      </div>
      {provider?.mode === 'sandbox' && provider.has_key && <div className="flex items-start gap-2 rounded-xl border border-gold-500/30 bg-gold-500/5 p-4 text-xs leading-6 text-gold-300"><FlaskConical size={16} className="mt-0.5 shrink-0" />{ar ? 'الوضع الحالي تجريبي (Sandbox): الصور الناتجة تحمل علامة Photoroom المائية ولأغراض الاختبار فقط. أضف مفتاح الإنتاج وحوّل الوضع إلى Production للحصول على صور نهائية نظيفة.' : 'Sandbox mode: results carry a Photoroom test watermark and are for evaluation only. Add a production key and switch to Production for clean final images.'}</div>}
    </div>
  );
}

const STAGE_LABELS = [
  { key: 'original', ar: 'الأصل', en: 'Original' },
  { key: 'cropped', ar: 'القص', en: 'Cropped' },
  { key: 'enhanced', ar: 'التحسين', en: 'Enhanced' },
  { key: 'background', ar: 'الخلفية', en: 'Background' },
  { key: 'final', ar: 'النهائي', en: 'Final' },
] as const;

function StagePreview({ job }: { job: Job }) {
  const stages = job.stages;
  if (!stages) return null;
  const keys: (keyof NonNullable<Job['stages']>)[] = ['original', 'cropped', 'enhanced', 'background', 'final'];
  const idx = Math.min(job.activeStage ?? 0, keys.length - 1);
  let i = idx;
  while (i > 0 && !stages[keys[i]]) i--;
  const src = stages[keys[i]];
  return <div className="relative overflow-hidden rounded-lg border border-navy-700/60"><img src={src} alt={String(keys[i])} className="max-h-72 w-full object-contain" /><span className="absolute bottom-1 start-1 rounded bg-navy-900/80 px-1.5 py-0.5 text-[9px] font-bold text-gold-300">{STAGE_LABELS[i].ar}</span></div>;
}

function CropAdjuster({ job, ar, onChange }: { job: Job; ar: boolean; onChange: (crop: { x: number; y: number; w: number; h: number } | null) => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const hasCrop = !!job.cropRegion;

  const getImageContentRect = () => {
    const img = imageRef.current;
    if (!img) return null;
    const rect = img.getBoundingClientRect();
    const naturalWidth = img.naturalWidth || job.analysis?.width || 0;
    const naturalHeight = img.naturalHeight || job.analysis?.height || 0;
    if (!naturalWidth || !naturalHeight || !rect.width || !rect.height) return null;
    const scale = Math.min(rect.width / naturalWidth, rect.height / naturalHeight);
    const width = naturalWidth * scale;
    const height = naturalHeight * scale;
    return {
      left: rect.left + (rect.width - width) / 2,
      top: rect.top + (rect.height - height) / 2,
      width,
      height,
      naturalWidth,
      naturalHeight,
    };
  };

  const pctFromEvent = (e: React.PointerEvent) => {
    const rect = getImageContentRect();
    if (!rect) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
      inside: e.clientX >= rect.left && e.clientX <= rect.left + rect.width && e.clientY >= rect.top && e.clientY <= rect.top + rect.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = pctFromEvent(e);
    if (!p?.inside) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const p = pctFromEvent(e);
    if (p) setDrag((current) => current ? { ...current, x1: p.x, y1: p.y } : null);
  };

  const finishSelection = () => {
    if (!drag) return;
    const x = Math.min(drag.x0, drag.x1);
    const y = Math.min(drag.y0, drag.y1);
    const w = Math.abs(drag.x1 - drag.x0);
    const h = Math.abs(drag.y1 - drag.y0);
    setDrag(null);
    if (w < 0.02 || h < 0.02) return;
    const rect = getImageContentRect();
    const naturalWidth = rect?.naturalWidth || job.analysis?.width || 1;
    const naturalHeight = rect?.naturalHeight || job.analysis?.height || 1;
    onChange({
      x: Math.round(x * naturalWidth),
      y: Math.round(y * naturalHeight),
      w: Math.max(1, Math.round(w * naturalWidth)),
      h: Math.max(1, Math.round(h * naturalHeight)),
    });
  };

  const overlayBox = (() => {
    const wrapper = boxRef.current?.getBoundingClientRect();
    const content = getImageContentRect();
    if (!wrapper || !content) return null;
    let x: number, y: number, w: number, h: number;
    if (drag) {
      x = Math.min(drag.x0, drag.x1) * content.width;
      y = Math.min(drag.y0, drag.y1) * content.height;
      w = Math.abs(drag.x1 - drag.x0) * content.width;
      h = Math.abs(drag.y1 - drag.y0) * content.height;
    } else if (hasCrop && job.cropRegion) {
      x = (job.cropRegion.x / content.naturalWidth) * content.width;
      y = (job.cropRegion.y / content.naturalHeight) * content.height;
      w = (job.cropRegion.w / content.naturalWidth) * content.width;
      h = (job.cropRegion.h / content.naturalHeight) * content.height;
    } else return null;
    return {
      left: content.left - wrapper.left + x,
      top: content.top - wrapper.top + y,
      width: w,
      height: h,
    };
  })();

  return (
    <div className="mt-2">
      <div
        ref={boxRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishSelection}
        onPointerCancel={finishSelection}
        onLostPointerCapture={finishSelection}
        className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-navy-700/60"
        title={ar ? 'اسحب بإصبعك أو القلم لتحديد منطقة المنتج' : 'Drag with touch, pen or mouse to select the product'}
      >
        <img
          ref={imageRef}
          src={job.originalUrl}
          alt="crop source"
          draggable={false}
          className="block max-h-64 w-full object-contain pointer-events-none"
        />
        {overlayBox && (
          <div
            className="pointer-events-none absolute border-2 border-gold-400 bg-gold-400/10"
            style={{ left: overlayBox.left, top: overlayBox.top, width: overlayBox.width, height: overlayBox.height }}
          />
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <button onClick={() => onChange(job.analysis ? suggestCrop(job.analysis) : null)} disabled={!job.analysis} className="btn-dark !px-2 !py-1 !text-[10px]"><Crop size={11} /> {ar ? 'قص ذكي' : 'Smart crop'}</button>
        <button onClick={() => onChange(null)} className="btn-dark !px-2 !py-1 !text-[10px]">{ar ? 'بدون قص (الصورة كاملة)' : 'No crop (full image)'}</button>
        {hasCrop && job.cropRegion && <span className="self-center text-[10px] text-silver-400">{job.cropRegion.w}×{job.cropRegion.h}px</span>}
      </div>
    </div>
  );
}
