import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Loader2, CheckCircle2, XCircle, AlertTriangle, Copy, ListTree, Sparkles } from 'lucide-react';

interface ImportReport {
  detected: number;
  imported: number;
  duplicates: number;
  failed: number;
  failures: string[];
  needsImageReview: number;
  source: string;
}

interface CatRow { id: string; slug: string; name_ar: string }

const CHUNK = 200;

/** Category inference from supplier rows: vehicle_make always wins, then name keywords. */
function inferCategory(vehicleMake: string, nameAr: string): string {
  const mk = vehicleMake.trim();
  if (mk) return 'parts-by-model';
  const n = nameAr.toLowerCase();
  if (/شاشة|شاشات|screen|رسيفر|reciver|receiver|صوت|speaker|سبيكر|saller|سماعات|مكبر|kmree|كاميرا|داش كام|مسجل|dvr|android|أندرويد|حساس|حساسات|بلوتوث|bluetooth|فلاشة|usb|mp3|fm|راديو|مغير الشرائط|شاحن|لمبات|لمبة|كشاف|صب ووفر|subwoofer|مكبر صوت|طلمبة|مكيت|تلفون|تليفزيون|محول|ريليه|فيوز|وصلة ولاعة|منفاخ|كنشات|مقبس ولاعة|مقياس ضغط/.test(n)) return 'entertainment';
  if (/تلبيسة|تلبيس|مقاعد|كوساية|فرش|غلاف مقعد|seat|سقف|دركسون|تنجيد|جلد|قماش|موكيت|أرضية|ارضية|إسفنج|اسفنج|مساند|بطانة|كسوة|تكسية|مكينة|سنتور|فوم|ليف|مبخر|كوى|مكواة|بخار|حلقات تثبيت|مشابك|إبرة|خيط|مقص|مواد التنجيد|دبابيس|دبوس|مسند رأس/.test(n)) return 'upholstery';
  if (/استيكر|ستيكر|شعار|خطوط|sticker|طباعة|ملصق|فيلم تظليل|فيلم حماية|شرائط|شريط/.test(n)) return 'stickers';
  if (/نانو|تلميع|شامبو|شمع|منطف|حماية طلاء|ppf|عازل|فرشاة|تنظيف|ملمع|برياقة|عجلة|واكس|بوليش|بخاخ|مزيل|طلاء سيراميك|معطر|منعم|ملمع إطارات|حماية بلاستيك|منطف داخلي|منطف زجاج|منطف عجلات|إزالة|فوطة|مسدس رش|ممسحة/.test(n)) return 'nano';
  if (/ترهيم|مقصات|نوابض|كماشة|مخمد|كفرات تعليق|سوستة تعليق|camber|lowering|هايدروليك|هيدروليك|ممص|صدمات/.test(n)) return 'suspension';
  if (/طفاية|إسعاف|اسعاف|كبس|زنبرك|عداد|طنبرك|مضخة|إنفليت|انفليت|كابل|منبه|فلاير|كسر|تعقب|إطار|اطارات|إطارات|مجس|مستشعر|تنبيه|شبة|قمع|جك|مفتاح عجلة|مفتاح صدام|مفتاح|مثلث|طارئ|طوارئ|جهاز تشغيل بطارية|بنشر/.test(n)) return 'safety';
  if (/عطر|معطر|وسادة|مخدة|حامل|حافظة|سلة|شمعة|علاقة|دعس|دواسة|موزع|قلم|كفر|غطاء|سجادة|مظلة|شمسية|منظم|لوح|مذية|تنظيم|شفاط|تجفيف|طبق|كيس|صندوق|مروحة|مبرد|سخان|ستائر|ستارة|شماسة|بطانية|تعليقة|جوال|موبايل|هاتف|ترمس|كوب|كوباية|علبة|نظارات|محفظة|قاعدة|جيب تخزين|حقيبة أدوات|غلاف ريموت|لاصق|أغطية براغي|اغطية براغي|حاجب مطر|نسافات|خطاف|درج جانبي|مراية|مساحة/.test(n)) return 'accessories';
  if (/زينة|ديكور|شبك|صدام|عتب|مرايا|استانلس|كروم|إضاءة|اضاءة|ليد|led|شعلة|أضواء|أكواب|حلقات|دواسات|بيدات|رفرف|كفرات|أغطية مرايا|شبك رياضي|جنوط/.test(n)) return 'decoration';
  if (/حماية|واقي/.test(n)) return 'protection';
  return 'accessories';
}

function parseNumber(v: string): number | null {
  const s = String(v || '').replace(/[^0-9.\-]/g, '');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseCsv(text: string): Record<string, string>[] {
  const clean = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cur.push(cell.trim()); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      cur.push(cell.trim()); cell = '';
      rows.push(cur); cur = [];
    } else cell += ch;
  }
  if (cell || cur.length) { cur.push(cell.trim()); rows.push(cur); }
  const lines = rows.filter((r) => r.some((c) => c !== ''));
  if (lines.length < 2) return [];
  const headers = lines[0].map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((cells) => {
    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h] = cells[i] || ''));
    return row;
  });
}

export default function AdminImport() {
  const { lang } = useApp();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [live, setLive] = useState({ imported: 0, failed: 0, duplicates: 0 });
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [queuedImages, setQueuedImages] = useState(0);

  const handleFile = async (file: File) => {
    setError('');
    setReport(null);
    setProgress(0);
    setTotal(0);
    setLive({ imported: 0, failed: 0, duplicates: 0 });
    setBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        throw new Error(lang === 'ar' ? 'انتهت جلسة الإدارة. سجّل الدخول ثم أعد المحاولة.' : 'Your admin session expired. Sign in and try again.');
      }
      const { data: adminResult, error: adminError } = await supabase.rpc('is_admin');
      if (adminError || adminResult !== true) {
        throw new Error(lang === 'ar' ? 'لا تملك صلاحية استيراد المنتجات.' : 'You do not have permission to import products.');
      }

      let rows: Record<string, string>[] = [];

      if (file.name.toLowerCase().endsWith('.csv')) {
        rows = parseCsv(await file.text());
      } else if (file.name.toLowerCase().match(/\.xlsx?$/)) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        rows = (XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' }) as Record<string, unknown>[]).map((r) => {
          const norm: Record<string, string> = {};
          Object.entries(r).forEach(([k, v]) => (norm[k.trim().toLowerCase()] = String(v ?? '').trim()));
          return norm;
        });
      } else {
        throw new Error(lang === 'ar' ? 'صيغة غير مدعومة — استخدم CSV أو Excel' : 'Unsupported format — use CSV or Excel');
      }

      const detected = rows.length;
      if (detected === 0) throw new Error(lang === 'ar' ? 'لم يتم العثور على صفوف بيانات' : 'No data rows found');

      const hasRequired = rows[0]['name_ar'] !== undefined || rows[0]['name'] !== undefined;
      if (!hasRequired) {
        throw new Error(
          lang === 'ar'
            ? 'العمود المطلوب غير موجود: name_ar (أو name). الأعمدة المدعومة: name_ar, name_en, sku, price, compare_at_price, stock, brand, manufacturer, compatible_models, vehicle_make, vehicle_model, vehicle_year, image, source_url, desc_ar, desc_en'
            : 'Required column missing: name_ar (or name). Supported: name_ar, name_en, sku, price, compare_at_price, stock, brand, manufacturer, compatible_models, vehicle_make, vehicle_model, vehicle_year, image, source_url, desc_ar, desc_en'
        );
      }

      const { data: cats, error: catsErr } = await supabase.from('categories').select('id, slug, name_ar');
      if (catsErr) throw catsErr;
      const catIds = new Map<string, string>(((cats || []) as CatRow[]).map((c) => [c.slug, c.id]));

      // dedupe within the file (keep first occurrence per sku)
      const seenSkus = new Set<string>();
      const payloads: Record<string, unknown>[] = [];
      let inFileDupes = 0;
      for (const r of rows) {
        const sku = (r.sku || '').trim() || null;
        const nameAr = (r.name_ar || r.name || '').trim();
        if (!nameAr) continue;
        if (sku) {
          if (seenSkus.has(sku)) { inFileDupes++; continue; }
          seenSkus.add(sku);
        }
        const image = (r.image || r.image_url || '').trim();
        const slugKey = (r.name_en || nameAr).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
        const slugTail = (sku || nameAr.slice(0, 12)).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-8);
        payloads.push({
          sku,
          slug: slugKey + '-' + slugTail,
          name_ar: nameAr,
          name_en: (r.name_en || nameAr).trim(),
          desc_ar: r.desc_ar || null,
          desc_en: r.desc_en || null,
          price: parseNumber(r.price),
          compare_at_price: parseNumber(r.compare_at_price),
          stock: parseNumber(r.stock) ?? 0,
          brand: r.brand || null,
          manufacturer: r.manufacturer || r.brand || null,
          compatible_models: r.compatible_models || null,
          vehicle_make: r.vehicle_make || null,
          vehicle_model: r.vehicle_model || null,
          vehicle_year: r.vehicle_year ? String(r.vehicle_year).trim() : null,
          source_url: r.source_url || null,
          images: image ? [image] : [],
          category_id: catIds.get(inferCategory(r.vehicle_make || '', nameAr)) || null,
          status: 'draft',
          is_sample: true,
        });
      }
      setTotal(payloads.length);

      let imported = 0;
      let duplicates = inFileDupes;
      let failed = 0;
      const failures: string[] = [];
      const needsImageReview = payloads.filter((p) => (p.images as string[]).length === 0).length;

      for (let i = 0; i < payloads.length; i += CHUNK) {
        const batch = payloads.slice(i, i + CHUNK);
        const { data, error: insErr } = await supabase
          .from('products')
          .upsert(batch, { onConflict: 'sku', ignoreDuplicates: true })
          .select('id, sku, images, category_id');
        if (insErr) {
          if (insErr.code === '42501' || /row-level security|permission denied|jwt|not authenticated/i.test(insErr.message)) {
            throw new Error(lang === 'ar' ? 'انتهت صلاحية جلسة الإدارة أو لا توجد صلاحية للكتابة. سجّل الدخول مجدداً.' : 'The admin session expired or does not have write access. Sign in again.');
          }
          // Retry rows only for data-specific errors so one bad row does not sink the chunk.
          for (const [j, p] of batch.entries()) {
            const { data: one, error: oneErr } = await supabase
              .from('products')
              .upsert([p], { onConflict: 'sku', ignoreDuplicates: true })
              .select('id');
            if (oneErr) {
              if (oneErr.code === '23505') duplicates++;
              else {
                failed++;
                if (failures.length < 10) failures.push('Row ' + (i + j + 2) + ': ' + oneErr.message);
              }
            } else imported += one?.length || 1;
          }
        } else {
          imported += (data || []).length;
        }

        // Queue imported image URLs into the AI studio. Independent of the import flow:
        // any failure here never blocks the remaining batches.
        try {
          const { data: sessionData2 } = await supabase.auth.getSession();
          const email = sessionData2.session?.user.email || '';
          const rows2 = (insErr ? [] : (data || [])) as { id: string; images: string[]; category_id: string | null }[];
          const imageJobs: Record<string, unknown>[] = [];
          for (const up of rows2) {
            for (const imgUrl of up.images || []) {
              if (!/^https?:\/\//.test(imgUrl)) continue;
              imageJobs.push({
                product_id: up.id,
                category_slug: [...catIds.entries()].find(([, id]) => id === up.category_id)?.[0] || null,
                source_image_url: imgUrl,
                status: 'pending',
                processed_by: email,
              });
            }
          }
          if (imageJobs.length > 0) {
            const { error: qErr2 } = await supabase.from('studio_images').insert(imageJobs);
            if (qErr2) throw qErr2;
            setQueuedImages((q) => q + imageJobs.length);
          }
        } catch (qErr) {
          console.error('studio queue:', qErr);
        }

        setLive({ imported, failed, duplicates });
        setProgress(Math.min(payloads.length, i + CHUNK));
      }

      if (imported === 0) {
        const why = failures[0]
          ? (lang === 'ar' ? 'فشل الاستيراد: ' : 'Import failed: ') + failures[0]
          : lang === 'ar'
            ? 'لم يتم استيراد أي منتج — كل الصفوف مكررة أو مستوردة سابقاً (' + duplicates + ' صف)'
            : 'Nothing was imported — every row is a duplicate or previously imported (' + duplicates + ' rows)';
        setError(why);
      }

      setReport({ detected, imported, duplicates, failed, failures, needsImageReview, source: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="mb-2 text-xl font-extrabold text-white">{lang === 'ar' ? 'مدير الاستيراد' : 'Import Manager'}</h1>
      <p className="mb-6 text-xs leading-6 text-silver-400">
        {lang === 'ar'
          ? 'ارفع ملف CSV أو Excel. الملفات الكبيرة (أكثر ألف صف) مدعومة وتُرفع على دفعات. تُوزع المنتجات تلقائياً على الأقسام: منتجات لها ماركة سيارة (Toyota، Nissan، Hyundai...) تذهب إلى قطع حسب ماركة السيارة، والبقية تفرز حسب اسم المنتج. جميع المنتجات تُستورد كمسودة مع كون الأسعار بالدولار كما وردت في الملف.'
          : 'Upload a CSV/Excel file. Large files (1000+ rows) are supported and uploaded in chunks. Products with a vehicle make go to Parts by Brand; the rest are classified by product name. All products import as drafts with USD prices kept as sourced.'}
      </p>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-12 text-center transition ${dragOver ? 'border-gold-400 bg-gold-500/10' : 'border-navy-600 hover:border-gold-500/50'}`}
      >
        {busy ? <Loader2 size={36} className="animate-spin text-gold-400" /> : <FileSpreadsheet size={36} className="text-gold-400" />}
        <span className="text-sm font-bold text-white">
          {busy
            ? progress > 0
              ? lang === 'ar'
                ? `جارين الرفع... ${progress} / ${total}`
                : `Uploading... ${progress} / ${total}`
              : lang === 'ar'
                ? 'جارين الاستيراد...'
                : 'Importing...'
            : lang === 'ar'
              ? 'اسحب ملف CSV أو Excel هنا أو اضغط للاختيار'
              : 'Drop a CSV/Excel file here or click to browse'}
        </span>
        <span className="text-[11px] text-silver-500">CSV, XLSX</span>
        <input
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); e.target.value = ''; }}
        />
      </label>

      {busy && total > 0 && (
        <div className="mt-4">
          <div className="mb-2 h-2 overflow-hidden rounded-full bg-navy-800">
            <div
              className="h-full rounded-full bg-gold-500 transition-all duration-300"
              style={{ width: total ? Math.round((progress / total) * 100) + '%' : '0%' }}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-[11px] font-bold">
            <span className="text-silver-300">
              {lang === 'ar' ? 'تمت معالجتها:' : 'Processed:'} {progress} / {total}
            </span>
            <span className="text-emerald-300">
              {lang === 'ar' ? 'تم رفعها:' : 'Uploaded:'} {live.imported}
            </span>
            <span className="text-gold-300">
              {lang === 'ar' ? 'مكررة:' : 'Duplicates:'} {live.duplicates}
            </span>
            <span className="text-red-300">
              {lang === 'ar' ? 'فشلت:' : 'Failed:'} {live.failed}
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-bold text-red-300">
          <AlertTriangle size={14} />
          {error}
        </p>
      )}

      {report && (
        <div className="card-dark mt-6 p-6">
          <h2 className="mb-4 text-sm font-extrabold text-gold-400">
            {lang === 'ar' ? 'تقرير الاستيراد' : 'Import Report'} — {report.source}
          </h2>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-navy-700 bg-navy-900 p-4 text-center">
              <p className="flex items-center justify-center gap-1 text-xl font-black text-white"><ListTree size={16} /> {report.detected}</p>
              <p className="text-[10px] text-silver-400">{lang === 'ar' ? 'تم اكتشافها' : 'Detected'}</p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
              <p className="flex items-center justify-center gap-1 text-xl font-black text-emerald-300"><CheckCircle2 size={16} /> {report.imported}</p>
              <p className="text-[10px] text-silver-400">{lang === 'ar' ? 'تم استيرادها' : 'Imported'}</p>
            </div>
            <div className="rounded-xl border border-gold-500/30 bg-gold-500/10 p-4 text-center">
              <p className="flex items-center justify-center gap-1 text-xl font-black text-gold-300"><Copy size={14} /> {report.duplicates}</p>
              <p className="text-[10px] text-silver-400">{lang === 'ar' ? 'مكررة/مستوردة سابلاً' : 'Duplicates'}</p>
            </div>
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-center">
              <p className="flex items-center justify-center gap-1 text-xl font-black text-red-300"><XCircle size={14} /> {report.failed}</p>
              <p className="text-[10px] text-silver-400">{lang === 'ar' ? 'فشلت' : 'Failed'}</p>
            </div>
          </div>
          {report.needsImageReview > 0 && (
            <p className="mb-4 flex items-center gap-2 rounded-lg border border-gold-500/30 bg-gold-500/5 px-4 py-3 text-xs font-bold text-gold-300">
              <AlertTriangle size={14} />
              {lang === 'ar'
                ? `${report.needsImageReview} منتجاً بدون صورة — تحتاج رفع صور يدوياً بعد المراجعة`
                : `${report.needsImageReview} product(s) without images — need manual image upload after review`}
            </p>
          )}
          {queuedImages > 0 && (
            <p className="mb-4 flex items-center gap-2 rounded-lg border border-gold-500/30 bg-gold-500/5 px-4 py-3 text-xs font-bold text-gold-300">
              <Sparkles size={14} />
              {lang === 'ar'
                ? `${queuedImages} صورة أُضيفت إلى طابور استوديو الصور الذكي — عالجها من صفحة «استوديو الصور الذكي»`
                : `${queuedImages} image(s) queued in the AI Studio — process them from the AI Product Studio page`}
            </p>
          )}
          {report.failures.length > 0 && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">
              <p className="mb-2 text-xs font-bold text-red-300">{lang === 'ar' ? 'تفاصيل الأخطاء (أول 10):' : 'Error details (first 10):'}</p>
              <ul className="space-y-1 text-[11px] text-red-200/80" dir="ltr">
                {report.failures.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}
          <p className="mt-4 text-[11px] text-silver-500">
            {lang === 'ar'
              ? 'جميع المنتجات المستوردة بحالة مسودة — راجع الأسعار والصور والمواصفات ثم انشرها من صفحة المنتجات.'
              : 'All imported products are drafts — review prices, images and specs, then publish from the Products page.'}
          </p>
        </div>
      )}
    </div>
  );
}