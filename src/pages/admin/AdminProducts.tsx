import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { uploadProductImage } from '@/lib/imageWatermark';
import { FALLBACK_WATERMARK } from '@/lib/utils';
import type { Category, Product, Subcategory, WatermarkSettings } from '@/lib/types';
import { Plus, Pencil, Trash2, Loader2, Upload, X, ImageIcon, FileSpreadsheet } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';

const emptyProduct = {
  sku: '',
  name_ar: '',
  name_en: '',
  desc_ar: '',
  desc_en: '',
  category_id: '',
  subcategory_id: '',
  price: '',
  compare_at_price: '',
  fixed_currency: '',
  fixed_price: '',
  vehicle_make: '',
  vehicle_model: '',
  vehicle_year: '',
  source_url: '',
  stock: '0',
  is_available: true,
  brand: '',
  manufacturer: '',
  compatible_models: '',
  specs: '',
  status: 'draft' as 'draft' | 'published',
  is_sample: false,
  images: [] as string[],
};

type FormState = typeof emptyProduct;

function productToForm(p: Product): FormState {
  return {
    sku: p.sku || '',
    name_ar: p.name_ar,
    name_en: p.name_en,
    desc_ar: p.desc_ar || '',
    desc_en: p.desc_en || '',
    category_id: p.category_id || '',
    subcategory_id: p.subcategory_id || '',
    price: p.price != null ? String(p.price) : '',
    compare_at_price: p.compare_at_price != null ? String(p.compare_at_price) : '',
    fixed_currency: p.fixed_currency || '',
    fixed_price: p.fixed_price != null ? String(p.fixed_price) : '',
    vehicle_make: p.vehicle_make || '',
    vehicle_model: p.vehicle_model || '',
    vehicle_year: p.vehicle_year || '',
    source_url: p.source_url || '',
    stock: String(p.stock),
    is_available: p.is_available,
    brand: p.brand || '',
    manufacturer: p.manufacturer || '',
    compatible_models: p.compatible_models || '',
    specs: (p.specs || []).map((s) => `${s.ar} | ${s.en}`).join('\n'),
    status: p.status,
    is_sample: p.is_sample,
    images: p.images || [],
  };
}

export default function AdminProducts() {
  const { lang, currencies } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [watermark, setWatermark] = useState<WatermarkSettings>(FALLBACK_WATERMARK);
  const [logoUrl, setLogoUrl] = useState(BRAND_LOGO_URL);
  const [editing, setEditing] = useState<FormState | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [search, setSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const csvRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    reload();
    supabase.from('categories').select('*').order('sort_order').then(({ data }) => setCategories(data || []));
    supabase.from('subcategories').select('*').order('sort_order').then(({ data }) => setSubcategories(data || []));
    supabase.from('settings').select('value').in('key', ['watermark', 'site']).then(({ data }) => {
      if (!data) return;
      const wm = data.find((d) => d.value?.opacity != null);
      if (wm) setWatermark({ ...FALLBACK_WATERMARK, ...wm.value });
      const site = data.find((d) => d.value?.logo_url != null);
      if (site?.value?.logo_url) setLogoUrl(site.value.logo_url);
    });
  }, []);

  const reload = () => {
    supabase.rpc('get_admin_products', { p_limit: 1000, p_offset: 0 }).then(({ data }) => setProducts((data as Product[]) || []));
  };

  const showMsg = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || !editing) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const result = await uploadProductImage(file, watermark, logoUrl);
        if (result) uploaded.push(result.publicUrl);
      }
      setEditing((prev) => (prev ? { ...prev, images: [...prev.images, ...uploaded] } : prev));
      showMsg(lang === 'ar' ? `تم رفع ${uploaded.length} صورة مع العلامة المائية` : `${uploaded.length} image(s) uploaded with watermark`);
    } catch {
      showMsg(lang === 'ar' ? 'فشل رفع الصور' : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const specs = editing.specs
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [ar, en] = line.split('|').map((s) => s.trim());
          return { ar: ar || '', en: en || ar || '' };
        });

      const payload = {
        sku: editing.sku.trim() || null,
        slug: editing.sku.trim() ? editing.sku.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') : null,
        name_ar: editing.name_ar.trim(),
        name_en: editing.name_en.trim() || editing.name_ar.trim(),
        desc_ar: editing.desc_ar.trim() || null,
        desc_en: editing.desc_en.trim() || null,
        category_id: editing.category_id || null,
        subcategory_id: editing.subcategory_id || null,
        price: editing.price ? Number(editing.price) : null,
        compare_at_price: editing.compare_at_price ? Number(editing.compare_at_price) : null,
        fixed_currency: editing.fixed_currency || null,
        fixed_price: editing.fixed_price ? Number(editing.fixed_price) : null,
        vehicle_make: editing.vehicle_make.trim() || null,
        vehicle_model: editing.vehicle_model.trim() || null,
        vehicle_year: editing.vehicle_year.trim() || null,
        source_url: editing.source_url.trim() || null,
        stock: Number(editing.stock) || 0,
        is_available: editing.is_available,
        brand: editing.brand.trim() || null,
        manufacturer: editing.manufacturer.trim() || null,
        compatible_models: editing.compatible_models.trim() || null,
        specs,
        images: editing.images,
        status: editing.status,
        is_sample: editing.is_sample,
        updated_at: new Date().toISOString(),
      };

      const { error } = editId
        ? await supabase.from('products').update(payload).eq('id', editId)
        : await supabase.from('products').insert(payload);
      if (error) throw error;
      setEditing(null);
      setEditId(null);
      reload();
      showMsg(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    } catch (err) {
      console.error(err);
      showMsg(lang === 'ar' ? 'خطأ في الحفظ — تأكد أن رمز المنتج (SKU) غير مكرر' : 'Save failed — make sure the SKU is unique');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(lang === 'ar' ? `حذف "${p.name_ar}"؟` : `Delete "${p.name_en}"?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) showMsg(error.message);
    reload();
  };

  const handleCsv = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const text = await files[0].text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) throw new Error('empty');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cells: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (const ch of line) {
          if (ch === '"') inQuotes = !inQuotes;
          else if (ch === ',' && !inQuotes) {
            cells.push(cur.trim());
            cur = '';
          } else cur += ch;
        }
        cells.push(cur.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, i) => (row[h] = cells[i] || ''));
        return row;
      });

      const payload = rows.map((r, i) => ({
        sku: r.sku || `CSV-${Date.now()}-${i}`,
        slug: r.sku ? r.sku.toLowerCase().replace(/[^a-z0-9-]/g, '-') : `csv-${Date.now()}-${i}`,
        name_ar: r.name_ar || r.name || r.sku || `product-${i}`,
        name_en: r.name_en || r.name_ar || r.name || `product-${i}`,
        desc_ar: r.desc_ar || null,
        desc_en: r.desc_en || null,
        price: r.price ? Number(r.price) : null,
        compare_at_price: r.compare_at_price ? Number(r.compare_at_price) : null,
        stock: r.stock ? Number(r.stock) : 0,
        brand: r.brand || null,
        manufacturer: r.manufacturer || null,
        compatible_models: r.compatible_models || null,
        status: 'draft' as const,
        is_sample: true,
        images: r.image ? [r.image] : [],
      }));

      // upsert in chunks so one duplicate SKU doesn't reject the whole file
      let imported = 0;
      let failed = 0;
      for (let i = 0; i < payload.length; i += 200) {
        const batch = payload.slice(i, i + 200);
        const { error: upErr } = await supabase.from('products').upsert(batch, { onConflict: 'sku', ignoreDuplicates: true });
        if (upErr) {
          for (const p of batch) {
            const { error: oneErr } = await supabase.from('products').upsert([p], { onConflict: 'sku', ignoreDuplicates: true });
            if (oneErr) failed++;
            else imported++;
          }
        } else imported += batch.length;
      }
      if (failed > 0) showMsg(lang === 'ar' ? `فشل استيراد ${failed} منتجاً — راجع الملف` : `${failed} row(s) failed`);
      reload();
      showMsg(lang === 'ar' ? `تم استيراد ${imported} منتجاً كمسودة (غير منشورة)` : `Imported ${imported} products as drafts`);
    } catch {
      showMsg(lang === 'ar' ? 'فشل الاستيراد — تحقق من صيغة الملف' : 'Import failed — check the file format');
    } finally {
      setBusy(false);
    }
  };

  const filtered = products.filter(
    (p) =>
      !search ||
      p.name_ar.includes(search) ||
      p.name_en.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-extrabold text-white">{lang === 'ar' ? 'المنتجات' : 'Products'}</h1>
        <div className="ms-auto flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
            className="input-emp !w-40 !py-2 !text-xs"
          />
          <button onClick={() => csvRef.current?.click()} className="btn-dark !py-2 !text-xs">
            <FileSpreadsheet size={14} />
            {lang === 'ar' ? 'استيراد CSV' : 'Import CSV'}
          </button>
          <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => handleCsv(e.target.files)} />
          <button
            onClick={() => {
              setEditId(null);
              setEditing({ ...emptyProduct });
            }}
            className="btn-gold !py-2 !text-xs"
          >
            <Plus size={14} />
            {lang === 'ar' ? 'منتج جديد' : 'New Product'}
          </button>
        </div>
      </div>

      {msg && <p className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">{msg}</p>}

      {editing && (
        <form onSubmit={handleSave} className="card-dark mb-8 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-gold-400">
              {editId ? (lang === 'ar' ? 'تعديل منتج' : 'Edit Product') : lang === 'ar' ? 'منتج جديد' : 'New Product'}
            </h2>
            <button type="button" onClick={() => { setEditing(null); setEditId(null); }} className="text-silver-400 hover:text-white">
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-emp">{lang === 'ar' ? 'الاسم بالعربية *' : 'Arabic name *'}</label>
              <input className="input-emp" value={editing.name_ar} onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })} required />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'الاسم بالإنجليزية *' : 'English name *'}</label>
              <input className="input-emp" value={editing.name_en} onChange={(e) => setEditing({ ...editing, name_en: e.target.value })} required />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'رمز المنتج SKU' : 'SKU'}</label>
              <input className="input-emp" dir="ltr" value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'العلامة التجارية' : 'Brand'}</label>
              <input className="input-emp" value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'الشركة المصنعة' : 'Manufacturer'}</label>
              <input className="input-emp" value={editing.manufacturer} onChange={(e) => setEditing({ ...editing, manufacturer: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'الموديلات المتوافقة' : 'Compatible models'}</label>
              <input className="input-emp" value={editing.compatible_models} onChange={(e) => setEditing({ ...editing, compatible_models: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-emp">{lang === 'ar' ? 'الوصف بالعربية' : 'Arabic description'}</label>
              <textarea className="input-emp min-h-[70px]" value={editing.desc_ar} onChange={(e) => setEditing({ ...editing, desc_ar: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-emp">{lang === 'ar' ? 'الوصف بالإنجليزية' : 'English description'}</label>
              <textarea className="input-emp min-h-[70px]" value={editing.desc_en} onChange={(e) => setEditing({ ...editing, desc_en: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'القسم' : 'Category'}</label>
              <select
                className="input-emp"
                value={editing.category_id}
                onChange={(e) => setEditing({ ...editing, category_id: e.target.value, subcategory_id: '' })}
              >
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{lang === 'ar' ? c.name_ar : c.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'القسم الفرعي' : 'Subcategory'}</label>
              <select
                className="input-emp"
                value={editing.subcategory_id}
                onChange={(e) => setEditing({ ...editing, subcategory_id: e.target.value })}
              >
                <option value="">—</option>
                {subcategories
                  .filter((s) => s.category_id === editing.category_id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'السعر (بالعملة الأساسية)' : 'Price (base currency)'}</label>
              <input type="number" step="0.01" min="0" className="input-emp" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'السعر قبل الخصم' : 'Compare-at price'}</label>
              <input type="number" step="0.01" min="0" className="input-emp" value={editing.compare_at_price} onChange={(e) => setEditing({ ...editing, compare_at_price: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'سعر ثابت بعملة محددة (اختياري)' : 'Fixed price currency (optional)'}</label>
              <select className="input-emp" value={editing.fixed_currency} onChange={(e) => setEditing({ ...editing, fixed_currency: e.target.value })}>
                <option value="">—</option>
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>{lang === 'ar' ? c.name_ar : c.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'قيمة السعر الثابت' : 'Fixed price value'}</label>
              <input type="number" step="0.01" min="0" className="input-emp" value={editing.fixed_price} onChange={(e) => setEditing({ ...editing, fixed_price: e.target.value })} disabled={!editing.fixed_currency} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'شركة السيارة (اختياري)' : 'Vehicle make (optional)'}</label>
              <input className="input-emp" dir="ltr" placeholder="Toyota" value={editing.vehicle_make} onChange={(e) => setEditing({ ...editing, vehicle_make: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'موديل السيارة (اختياري)' : 'Vehicle model (optional)'}</label>
              <input className="input-emp" dir="ltr" placeholder="Camry" value={editing.vehicle_model} onChange={(e) => setEditing({ ...editing, vehicle_model: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'سنة الصنع (اختياري)' : 'Vehicle year (optional)'}</label>
              <input className="input-emp" dir="ltr" placeholder="2020-2024" value={editing.vehicle_year} onChange={(e) => setEditing({ ...editing, vehicle_year: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'رابط المصدر الأصلي' : 'Source URL'}</label>
              <input className="input-emp" dir="ltr" value={editing.source_url} onChange={(e) => setEditing({ ...editing, source_url: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'الكمية المتوفرة' : 'Stock'}</label>
              <input type="number" min="0" className="input-emp" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: e.target.value })} />
            </div>
            <div>
              <label className="label-emp">{lang === 'ar' ? 'حالة النشر' : 'Status'}</label>
              <select className="input-emp" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'draft' | 'published' })}>
                <option value="draft">{lang === 'ar' ? 'مسودة' : 'Draft'}</option>
                <option value="published">{lang === 'ar' ? 'منشور' : 'Published'}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label-emp">
                {lang === 'ar' ? 'المواصفات — سطر لكل مواصفة بصيغة: عربي | English' : 'Specs — one per line as: Arabic | English'}
              </label>
              <textarea className="input-emp min-h-[70px]" dir="ltr" value={editing.specs} onChange={(e) => setEditing({ ...editing, specs: e.target.value })} />
            </div>
            <div className="flex items-center gap-6 sm:col-span-2">
              <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
                <input type="checkbox" checked={editing.is_available} onChange={(e) => setEditing({ ...editing, is_available: e.target.checked })} />
                {lang === 'ar' ? 'متوفر للبيع' : 'Available'}
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
                <input type="checkbox" checked={editing.is_sample} onChange={(e) => setEditing({ ...editing, is_sample: e.target.checked })} />
                {lang === 'ar' ? 'منتج تجريبي' : 'Sample product'}
              </label>
            </div>
          </div>

          {/* Images */}
          <div className="mt-6 border-t border-navy-800 pt-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-gold-400">{lang === 'ar' ? 'صور المنتج' : 'Product Images'}</h3>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-dark !py-1.5 !text-[11px]">
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                {lang === 'ar' ? 'رفع صور (مع العلامة المائية)' : 'Upload (watermarked)'}
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => handleUpload(e.target.files)} />
            </div>
            <div className="flex flex-wrap gap-2">
              {editing.images.map((img, i) => (
                <div key={i} className="relative h-20 w-24 overflow-hidden rounded-lg border border-navy-700">
                  <img src={img} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, images: editing.images.filter((_, j) => j !== i) })}
                    className="absolute end-1 top-1 rounded-full bg-navy-950/80 p-1 text-silver-300 hover:text-red-400"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
              {editing.images.length === 0 && (
                <p className="text-[11px] text-silver-500">{lang === 'ar' ? 'لا توجد صور بعد' : 'No images yet'}</p>
              )}
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <button type="submit" disabled={busy} className="btn-gold !py-2 !text-xs">
              {busy && <Loader2 size={14} className="animate-spin" />}
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
            <button type="button" onClick={() => { setEditing(null); setEditId(null); }} className="btn-outline !py-2 !text-xs">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      <div className="card-dark overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-navy-800 text-silver-400">
              <th className="p-3 text-start">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
              <th className="p-3 text-start">SKU</th>
              <th className="p-3 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
              <th className="p-3 text-start">{lang === 'ar' ? 'المخزون' : 'Stock'}</th>
              <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-b border-navy-800/50 text-silver-200">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-12 shrink-0 overflow-hidden rounded bg-navy-800">
                      {p.images?.[0] && <img src={p.images[0]} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <span className="font-bold">{lang === 'ar' ? p.name_ar : p.name_en}</span>
                    {p.is_sample && <span className="rounded bg-navy-700 px-1.5 py-0.5 text-[9px] text-gold-300">{lang === 'ar' ? 'تجريبي' : 'sample'}</span>}
                  </div>
                </td>
                <td className="p-3" dir="ltr">{p.sku || '—'}</td>
                <td className="p-3">{p.price ?? '—'}</td>
                <td className="p-3">{p.stock}</td>
                <td className="p-3">
                  <span className={p.status === 'published' ? 'text-emerald-400' : 'text-silver-500'}>
                    {p.status === 'published' ? (lang === 'ar' ? 'منشور' : 'Published') : lang === 'ar' ? 'مسودة' : 'Draft'}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => {
                        setEditId(p.id);
                        setEditing(productToForm(p));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="rounded p-1.5 text-silver-400 hover:text-gold-400"
                    >
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => handleDelete(p)} className="rounded p-1.5 text-silver-400 hover:text-red-400">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="p-6 text-xs text-silver-500">{lang === 'ar' ? 'لا توجد منتجات' : 'No products'}</p>}
      </div>
    </div>
  );
}