import { supabase } from './supabase';
import { BRAND_LOGO_URL } from './brand';
import type { WatermarkSettings } from './types';

export type StudioBackground = 'white' | 'silver' | 'gradient' | 'navy' | 'white-shadow';
export type EnhanceLevel = 'none' | 'standard' | 'high';
export type OutputSizeTemplate = '1200x1200' | '1600x1600' | '1200x1500' | '1600x900' | 'original';

export interface StudioOptions {
  background: StudioBackground;
  enhanceLevel: EnhanceLevel;
  watermark: WatermarkSettings;
  useExternal: boolean;
  outputSize?: string;
  cropRegion?: { x: number; y: number; w: number; h: number } | null;
}

export const OUTPUT_SIZE_OPTIONS = ['1000x1000', '1200x1200', '1600x1600', 'originalImage', 'auto'] as const;
export const DEFAULT_OUTPUT_SIZE = '1200x1200';

/** Size templates for the intelligence studio: template -> [w, h] (null = keep source aspect). */
export const SIZE_TEMPLATES: Record<OutputSizeTemplate, [number, number] | null> = {
  '1200x1200': [1200, 1200],
  '1600x1600': [1600, 1600],
  '1200x1500': [1200, 1500],
  '1600x900': [1600, 900],
  original: null,
};
export const OUTPUT_TEMPLATE_OPTIONS: OutputSizeTemplate[] = ['1200x1200', '1600x1600', '1200x1500', '1600x900', 'original'];
export const DEFAULT_TEMPLATE: OutputSizeTemplate = '1200x1200';
/** Largest dimension the external engine receives after safe downscale. */
const EXTERNAL_MAX_DIM = 2000;

export interface StudioProcessResult {
  blob: Blob;
  sourceMin: number;
  qualityScore: number;
  qualityFlags: string[];
  provider: string;
  mode: 'local' | 'sandbox' | 'production';
  stages: StageOutputs;
  analysis: ImageAnalysis;
}

/** Per-stage image outputs (dataURLs) for the 5-stage review strip. */
export interface StageOutputs {
  original: string;
  cropped?: string;
  enhanced?: string;
  background?: string;
  final?: string;
}

export interface ImageAnalysis {
  width: number;
  height: number;
  format: string;
  sizeBytes: number;
  minDim: number;
  megapixels: number;
  isScreenshot: boolean;
  screenshotReason: string | null;
  multiProduct: boolean;
  regions: { x: number; y: number; w: number; h: number }[];
  warnings: string[];
}

export interface ProviderRow {
  provider: string;
  label: string;
  mode: 'sandbox' | 'production';
  enabled: boolean;
  has_key: boolean;
  used_month: number;
  used_day: number;
  monthly_limit: number | null;
  daily_limit: number | null;
  last_success_at: string | null;
  last_error: string | null;
}

const SIZE = 1600;

const ENHANCE_FILTERS: Record<EnhanceLevel, string> = {
  none: 'none',
  standard: 'brightness(1.04) contrast(1.08) saturation(1.06)',
  high: 'brightness(1.06) contrast(1.14) saturation(1.1)',
};

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('failed to load image'));
    img.src = src;
  });
}

async function loadWatermarkLogo(primaryUrl: string): Promise<HTMLImageElement | null> {
  const candidates = [primaryUrl, BRAND_LOGO_URL].filter((url, index, all) => url && all.indexOf(url) === index);
  for (const candidate of candidates) {
    try {
      return await loadImg(candidate);
    } catch {
      continue;
    }
  }
  return null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('failed to read file'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}

function dataUrl(img: HTMLImageElement | HTMLCanvasElement, type = 'image/jpeg', q = 0.92): string {
  const c = document.createElement('canvas');
  c.width = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  c.height = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const ctx = c.getContext('2d');
  if (ctx) ctx.drawImage(img, 0, 0);
  return c.toDataURL(type, q);
}

export async function getProvider(): Promise<ProviderRow | null> {
  const { data } = await supabase
    .from('studio_provider')
    .select('provider, label, mode, enabled, api_key, used_month, used_day, monthly_limit, daily_limit, last_success_at, last_error')
    .eq('id', 1)
    .maybeSingle();
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    provider: String(row.provider),
    label: String(row.label),
    mode: (row.mode === 'production' ? 'production' : 'sandbox'),
    enabled: row.enabled === true,
    has_key: typeof row.api_key === 'string' && row.api_key.length > 0,
    used_month: Number(row.used_month || 0),
    used_day: Number(row.used_day || 0),
    monthly_limit: (row.monthly_limit as number | null) ?? null,
    daily_limit: (row.daily_limit as number | null) ?? null,
    last_success_at: (row.last_success_at as string | null) ?? null,
    last_error: (row.last_error as string | null) ?? null,
  };
}

async function callStudioProcess(body: Record<string, unknown>): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('انتهت الجلسة. أعد تسجيل الدخول.');
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/studio-process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!json || json.error) throw new Error(json?.error || `فشل الاتصال (${res.status})`);
  if (!json.resultBase64) throw new Error('استجابة غير متوقعة من خدمة المعالجة');
  return json.resultBase64 as string;
}

export async function testProviderConnection(): Promise<{ ok: boolean; error?: string; mode?: string }> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) return { ok: false, error: 'انتهت الجلسة' };
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/studio-process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'test-connection' }),
    });
    const json = await res.json().catch(() => null);
    return { ok: json?.ok === true, error: json?.error, mode: json?.mode };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ غير معروف' };
  }
}

/* ------------------------------------------------------------------ */
/* المرحلة 1: التحليل والتهيئة (any size / any source / safe intake)  */
/* ------------------------------------------------------------------ */

export interface PreparedImage {
  file: File;
  analysis: ImageAnalysis;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  const warnings: string[] = [];
  const url = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImg(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error('صورة غير صالحة أو تالفة');
  const minDim = Math.min(w, h);
  const mp = (w * h) / 1_000_000;

  if (minDim < 300) warnings.push('دقة منخفضة جداً (أقل من 300 بكسل) — قد تكون النتيجة غير صالحة للنشر');
  else if (minDim < 600) warnings.push('دقة منخفضة — يُنصح برفع صورة أوضح');
  if (mp > 24) warnings.push('الصورة كبيرة جداً — سيتم ضغطها تلقائياً قبل المعالجة');
  if (w / h > 3 || h / w > 3) warnings.push('أبعاد غير معتادة (صورة طويلة/عريضة جداً) — يُنصح بقصّها قبل المعالجة');

  const analysis: ImageAnalysis = {
    width: w,
    height: h,
    format: file.type || 'unknown',
    sizeBytes: file.size,
    minDim,
    megapixels: Math.round(mp * 10) / 10,
    ...await detectFeatures(file, img, warnings),
    warnings,
  };
  return { file, analysis };
}

/**
 * Heuristic feature detection, fully local (no AI claims, no external calls):
 * scans edge strips for uniform UI bars (screenshot sign) and scans the
 * interior grid for distinct high-contrast blobs (possible multi-product).
 */
async function detectFeatures(
  file: File,
  img: HTMLImageElement,
  warnings: string[]
): Promise<Pick<ImageAnalysis, 'isScreenshot' | 'screenshotReason' | 'multiProduct' | 'regions'>> {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { isScreenshot: false, screenshotReason: null, multiProduct: false, regions: [] };
  ctx.drawImage(img, 0, 0, S, S);
  const { data } = ctx.getImageData(0, 0, S, S);

  const lum = (i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];

  // Edge strips: WhatsApp/web screenshots have uniform UI bars (headers, toolbars).
  const stripStat = (y0: number, y1: number) => {
    let sum = 0, sumSq = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = 0; x < S; x++) {
      const l = lum((y * S + x) * 4);
      sum += l; sumSq += l * l; n++;
    }
    const mean = sum / n;
    return { mean, std: Math.sqrt(Math.max(0, sumSq / n - mean * mean)) };
  };
  const bands = { top: stripStat(0, 8), bottom: stripStat(S - 8, S), mid: stripStat(48, 80) };
  let isScreenshot = false;
  let reason: string | null = null;
  if (bands.top.std < 10 && bands.top.mean < 60) { isScreenshot = true; reason = 'شريط علوي داكن موحّد (يبدو شاشة تطبيق مثل واتساب)'; }
  else if (bands.top.std < 8 && bands.bottom.std < 8) { isScreenshot = true; reason = 'أشرطة علوية وسفلية موحّدة (واجهة تطبيق)'; }
  else if (bands.bottom.std < 10 && bands.bottom.mean < 55) { isScreenshot = true; reason = 'شريط سفلي موحّد (حقل كتابة أو أزرار تطبيق)'; }
  if (isScreenshot) warnings.push('تبدو الصورة لقطة شاشة — استخدم القص الذكي/اليدوي لاستخراج المنتج قبل المعالجة');

  // Interior grid: count cells that differ strongly from the row background estimate.
  const cellVar = (x0: number, y0: number, cs: number) => {
    let sum = 0, sumSq = 0, n = 0;
    for (let y = y0; y < y0 + cs; y++) for (let x = x0; x < x0 + cs; x++) {
      const l = lum((y * S + x) * 4);
      sum += l; sumSq += l * l; n++;
    }
    const mean = sum / n;
    return { mean, std: Math.sqrt(Math.max(0, sumSq / n - mean * mean)) };
  };
  const G = 6;
  const cs = S / G;
  const cells: { std: number; mean: number; gx: number; gy: number }[] = [];
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const st = cellVar(Math.round(gx * cs), Math.round(gy * cs), Math.ceil(cs));
    cells.push({ ...st, gx, gy });
  }
  const stds = cells.map((c2) => c2.std).sort((a, b) => a - b);
  const p40 = stds[Math.floor(stds.length * 0.4)];
  const active = cells.filter((c2) => c2.std > Math.max(18, p40 * 1.6));
  // Cluster active cells into connected groups (4-neighbour).
  const key = (gx: number, gy: number) => gy * G + gx;
  const groups: Set<number>[] = [];
  const visited = new Set<number>();
  for (const c2 of active) {
    if (visited.has(key(c2.gx, c2.gy))) continue;
    const group = new Set<number>();
    const stack = [c2];
    while (stack.length) {
      const cur = stack.pop()!;
      const k = key(cur.gx, cur.gy);
      if (visited.has(k)) continue;
      visited.add(k);
      group.add(k);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nb = cells.find((o) => o.gx === cur.gx + dx && o.gy === cur.gy + dy);
        if (nb && active.includes(nb) && !visited.has(key(nb.gx, nb.gy))) stack.push(nb);
      }
    }
    groups.push(group);
  }
  const regions = groups
    .filter((g) => g.size >= 2)
    .map((g) => {
      let x0 = G, y0 = G, x1 = 0, y1 = 0;
      for (const k of g) {
        const gx = k % G, gy = Math.floor(k / G);
        x0 = Math.min(x0, gx); y0 = Math.min(y0, gy);
        x1 = Math.max(x1, gx); y1 = Math.max(y1, gy);
      }
      return { x: (x0 / G) * img.naturalWidth, y: (y0 / G) * img.naturalHeight, w: ((x1 - x0 + 1) / G) * img.naturalWidth, h: ((y1 - y0 + 1) / G) * img.naturalHeight };
    });
  const multiProduct = regions.length > 1;
  if (multiProduct) warnings.push(`تم رصد ${regions.length} مناطق مرشحة — قد تحتوي الصورة أكثر من منتج، حدّد المنتج المطلوب بالقص`);
  return { isScreenshot, screenshotReason: reason, multiProduct, regions };
}

/**
 * Safe intake for the external engine: downscales huge images (e.g. 4000px
 * phone shots) to at most EXTERNAL_MAX_DIM on the long side so uploads stay
 * fast and APIs stay reliable. Content is never cropped here.
 */
export async function intakeForProcessing(image: Blob): Promise<{ file: Blob; downscaled: boolean }> {
  const img = await loadImg(URL.createObjectURL(image));
  const long = Math.max(img.naturalWidth, img.naturalHeight);
  if (long <= EXTERNAL_MAX_DIM && image.size < 8 * 1024 * 1024) {
    return { file: image, downscaled: false };
  }
  const scale = Math.min(1, EXTERNAL_MAX_DIM / long);
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
  if (!blob) throw new Error('فشل تجهيز الصورة');
  return { file: blob, downscaled: true };
}

/**
 * Smart crop suggestion: for screenshots, trims the detected UI bands; for
 * multi-product images, expands the chosen candidate region. Falls back to
 * the full image. Returns coordinates in natural pixels.
 */
export function suggestCrop(
  analysis: ImageAnalysis,
  regionIndex?: number
): { x: number; y: number; w: number; h: number } | null {
  const { width: w, height: h, isScreenshot, multiProduct, regions } = analysis;
  if (regionIndex != null && regions[regionIndex]) {
    const r = regions[regionIndex];
    const pad = 0.04;
    return {
      x: Math.max(0, Math.round(r.x - r.w * pad)),
      y: Math.max(0, Math.round(r.y - r.h * pad)),
      w: Math.min(w, Math.round(r.w * (1 + pad * 2))),
      h: Math.min(h, Math.round(r.h * (1 + pad * 2))),
    };
  }
  if (isScreenshot) {
    // WhatsApp layout: ~7% top bar, ~9% bottom bar. Trim conservatively.
    const top = Math.round(h * 0.07);
    const bottom = Math.round(h * 0.09);
    return { x: 0, y: top, w, h: h - top - bottom };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Composition (background -> enhance -> shadow -> watermark)          */
/* ------------------------------------------------------------------ */

function drawBackground(ctx: CanvasRenderingContext2D, background: StudioBackground, size: number) {
  if (background === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#f5f6f8');
    g.addColorStop(1, '#d8dbe2');
    ctx.fillStyle = g;
  } else if (background === 'navy') {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#0d1b33');
    g.addColorStop(1, '#070f1f');
    ctx.fillStyle = g;
  } else if (background === 'silver') {
    ctx.fillStyle = '#e8eaee';
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillRect(0, 0, size, size);
  if (background === 'white-shadow') {
    const g = ctx.createRadialGradient(size / 2, size * 0.62, size * 0.1, size / 2, size * 0.62, size * 0.55);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
}

function drawWatermark(ctx: CanvasRenderingContext2D, logo: HTMLImageElement, wm: WatermarkSettings, size: number) {
  const wmMargin = Math.round(size * 0.03);
  const logoW = Math.round((size * wm.size_percent) / 100);
  const logoH = Math.round(logoW * (logo.height / logo.width));
  let lx = wmMargin;
  let ly = wmMargin;
  if (wm.position === 'top-right' || wm.position === 'bottom-right') lx = size - logoW - wmMargin;
  if (wm.position === 'bottom-left' || wm.position === 'bottom-right') ly = size - logoH - wmMargin;
  if (wm.position === 'center') {
    lx = Math.round((size - logoW) / 2);
    ly = Math.round((size - logoH) / 2);
  }
  ctx.save();
  ctx.globalAlpha = wm.opacity;
  ctx.drawImage(logo, lx, ly, logoW, logoH);
  ctx.restore();
}

function fitInto(
  product: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  marginPct = 0.08
): { x: number; y: number; w: number; h: number } {
  const margin = Math.min(canvasW, canvasH) * marginPct;
  const scale = Math.min((canvasW - margin * 2) / product.width, (canvasH - margin * 2) / product.height);
  const w = product.width * scale;
  const h = product.height * scale;
  return { x: (canvasW - w) / 2, y: (canvasH - h) / 2, w, h };
}

function renderToBlob(
  product: HTMLImageElement,
  opts: StudioOptions,
  logo: HTMLImageElement | null,
  outW: number,
  outH: number
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  drawBackground(ctx, opts.background, outW);
  const box = fitInto(product, outW, outH);
  ctx.save();
  ctx.filter = ENHANCE_FILTERS[opts.enhanceLevel];
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(product, box.x, box.y, box.w, box.h);
  ctx.restore();
  if (logo && opts.watermark.enabled) drawWatermark(ctx, logo, opts.watermark, outW);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('failed to encode image'))), 'image/jpeg', 0.9);
  });
}

function cropToBlob(source: HTMLImageElement, crop: { x: number; y: number; w: number; h: number }): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = Math.round(crop.w);
  c.height = Math.round(crop.h);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  return new Promise<Blob>((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('failed to encode crop'))), 'image/jpeg', 0.95);
  });
}

/* ------------------------------------------------------------------ */
/* Main pipeline                                                       */
/* ------------------------------------------------------------------ */

export async function processStudioImage(
  file: File,
  opts: StudioOptions,
  logoUrl: string,
  onStage?: (stage: 'prepare' | 'crop' | 'enhance' | 'background' | 'final' | 'done') => void
): Promise<StudioProcessResult> {
  onStage?.('prepare');
  const prepared = await prepareImage(file);
  const analysis = prepared.analysis;

  // Working source: the crop region if provided (manual or suggested), else full image.
  const full = await loadImg(URL.createObjectURL(file));
  let working: HTMLImageElement = full;
  let workingBlob: Blob = file;
  let cropUsed: { x: number; y: number; w: number; h: number } | null = null;

  if (opts.cropRegion) {
    onStage?.('crop');
    cropUsed = opts.cropRegion;
    const clamped = {
      x: Math.max(0, Math.min(opts.cropRegion.x, full.naturalWidth - 1)),
      y: Math.max(0, Math.min(opts.cropRegion.y, full.naturalHeight - 1)),
      w: Math.min(opts.cropRegion.w, full.naturalWidth - Math.max(0, opts.cropRegion.x)),
      h: Math.min(opts.cropRegion.h, full.naturalHeight - Math.max(0, opts.cropRegion.y)),
    };
    const cb = await cropToBlob(full, clamped);
    workingBlob = cb;
    working = await loadImg(URL.createObjectURL(cb));
  }

  // External AI (background removal / composition) receives the working image.
  let aiSource: HTMLImageElement | null = null;
  let provider = 'local-canvas';
  let mode: StudioProcessResult['mode'] = 'local';
  if (opts.useExternal) {
    onStage?.('background');
    const intake = await intakeForProcessing(workingBlob);
    const base64 = await blobToBase64(intake.file);
    const resultBase64 = await callStudioProcess({
      action: 'process',
      imageBase64: base64,
      outputSize: opts.outputSize === 'original' ? 'originalImage' : (opts.outputSize || DEFAULT_OUTPUT_SIZE),
    });
    const aiBlob = base64ToBlob(resultBase64);
    aiSource = await loadImg(URL.createObjectURL(aiBlob));
    const prov = await getProvider();
    provider = prov?.provider || 'photoroom';
    mode = prov?.mode === 'production' ? 'production' : 'sandbox';
  }

  onStage?.('enhance');
  const product = aiSource || working;

  // Stage previews (review strip).
  const stages: StageOutputs = { original: dataUrl(full) };
  if (cropUsed) stages.cropped = dataUrl(working);
  stages.enhanced = dataUrl(product);
  if (aiSource) stages.background = dataUrl(aiSource);

  const template = opts.outputSize && opts.outputSize in SIZE_TEMPLATES
    ? SIZE_TEMPLATES[opts.outputSize as OutputSizeTemplate]
    : SIZE_TEMPLATES[DEFAULT_TEMPLATE];
  const outW = template ? template[0] : product.width;
  const outH = template ? template[1] : product.height;

  onStage?.('final');
  const logo = opts.watermark.enabled
    ? await loadWatermarkLogo(logoUrl)
    : null;
  const blob = await renderToBlob(product, opts, logo, outW, outH);
  stages.final = dataUrl(await loadImg(URL.createObjectURL(blob)));

  onStage?.('done');

  const flags: string[] = [...analysis.warnings];
  if (!opts.watermark.enabled) flags.push('الشعار غير مفعّل في إعدادات المعالجة');
  if (mode === 'sandbox') flags.push('نتيجة Sandbox — تحتوي علامة Photoroom المؤقتة ولا تصلح للنشر النهائي');
  if (!opts.useExternal && (analysis.isScreenshot || analysis.multiProduct)) {
    flags.push('تمت المعالجة محلياً دون إزالة خلفية — فعّل المحرك الخارجي للحصول على خلفية نظيفة');
  }

  const score = Math.max(
    10,
    Math.min(100, Math.round((analysis.minDim / 1200) * 80) + (opts.enhanceLevel !== 'none' ? 10 : 0) + (logo ? 10 : 0))
  );

  return {
    blob,
    sourceMin: analysis.minDim,
    qualityScore: score,
    qualityFlags: flags,
    provider,
    mode,
    stages,
    analysis,
  };
}
