import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { uploadProductImage } from '@/lib/imageWatermark';
import { FALLBACK_WATERMARK } from '@/lib/utils';
import type { HeroSlider } from '@/lib/types';
import { Trash2, Loader2, Upload } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';

const emptySlide = {
  title_ar: '',
  title_en: '',
  subtitle_ar: '',
  subtitle_en: '',
  image_url: '',
  cta_label_ar: 'اكتشف المنتجات',
  cta_label_en: 'Discover Products',
  link_url: '/products',
};

export default function AdminSliders() {
  const { lang } = useApp();
  const [slides, setSlides] = useState<HeroSlider[]>([]);
  const [form, setForm] = useState({ ...emptySlide });
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = () => {
    supabase.from('hero_sliders').select('*').order('sort_order').then(({ data }) => setSlides(data || []));
  };

  useEffect(() => reload(), []);

  const showMsg = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title_ar.trim() || !form.image_url) return;
    setBusy(true);
    const payload = {
      title_ar: form.title_ar.trim(),
      title_en: form.title_en.trim() || form.title_ar.trim(),
      subtitle_ar: form.subtitle_ar.trim() || null,
      subtitle_en: form.subtitle_en.trim() || null,
      image_url: form.image_url,
      cta_label_ar: form.cta_label_ar.trim() || 'اكتشف المنتجات',
      cta_label_en: form.cta_label_en.trim() || 'Discover Products',
      link_url: form.link_url.trim() || '/products',
    };
    const { error } = editId
      ? await supabase.from('hero_sliders').update(payload).eq('id', editId)
      : await supabase.from('hero_sliders').insert({ ...payload, sort_order: slides.length + 1 });
    if (error) showMsg(error.message);
    else {
      setForm({ ...emptySlide });
      setEditId(null);
      reload();
      showMsg(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    }
    setBusy(false);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.[0]) return;
    setUploading(true);
    try {
      const result = await uploadProductImage(files[0], { ...FALLBACK_WATERMARK, enabled: false }, BRAND_LOGO_URL);
      if (result) setForm((f) => ({ ...f, image_url: result.publicUrl }));
    } catch {
      showMsg(lang === 'ar' ? 'فشل رفع الصورة' : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const toggle = async (s: HeroSlider) => {
    const { error } = await supabase.from('hero_sliders').update({ is_active: !s.is_active }).eq('id', s.id);
    if (error) showMsg(error.message);
    reload();
  };

  const remove = async (s: HeroSlider) => {
    if (!confirm(lang === 'ar' ? 'حذف هذه الشريحة؟' : 'Delete this slide?')) return;
    const { error } = await supabase.from('hero_sliders').delete().eq('id', s.id);
    if (error) showMsg(error.message);
    reload();
  };

  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold text-white">{lang === 'ar' ? 'السلايدات الرئيسية' : 'Hero Sliders'}</h1>
      {msg && <p className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">{msg}</p>}

      <form onSubmit={handleSave} className="card-dark mb-6 p-5">
        <h2 className="mb-4 text-sm font-extrabold text-gold-400">
          {editId ? (lang === 'ar' ? 'تعديل شريحة' : 'Edit Slide') : lang === 'ar' ? 'إضافة شريحة جديدة' : 'Add New Slide'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className="input-emp" placeholder={lang === 'ar' ? 'العنوان بالعربية *' : 'Arabic title *'} value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} required />
          <input className="input-emp" placeholder={lang === 'ar' ? 'العنوان بالإنجليزية' : 'English title'} dir="ltr" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input className="input-emp" placeholder={lang === 'ar' ? 'الوصف الفرعي (عربي)' : 'Subtitle (AR)'} value={form.subtitle_ar} onChange={(e) => setForm({ ...form, subtitle_ar: e.target.value })} />
          <input className="input-emp" placeholder={lang === 'ar' ? 'الوصف الفرعي (إنجليزي)' : 'Subtitle (EN)'} dir="ltr" value={form.subtitle_en} onChange={(e) => setForm({ ...form, subtitle_en: e.target.value })} />
          <input className="input-emp" placeholder={lang === 'ar' ? 'نص الزر (عربي)' : 'Button label (AR)'} value={form.cta_label_ar} onChange={(e) => setForm({ ...form, cta_label_ar: e.target.value })} />
          <input className="input-emp" placeholder={lang === 'ar' ? 'نص الزر (إنجليزي)' : 'Button label (EN)'} dir="ltr" value={form.cta_label_en} onChange={(e) => setForm({ ...form, cta_label_en: e.target.value })} />
          <input className="input-emp" placeholder={lang === 'ar' ? 'رابط الزر (مثال: /products?category=decoration)' : 'Button link (e.g. /products?category=decoration)'} dir="ltr" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })} />
          <div className="flex items-center gap-3">
            <label className="btn-dark cursor-pointer !py-2 !text-xs shrink-0">
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              {lang === 'ar' ? 'رفع صورة' : 'Upload image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleUpload(e.target.files)} />
            </label>
            {form.image_url && <img src={form.image_url} alt="" className="h-10 w-16 rounded border border-navy-700 object-cover" />}
          </div>
          {form.image_url && (
            <input className="input-emp sm:col-span-2 !text-[11px]" dir="ltr" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="Image URL" />
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={busy || !form.image_url} className="btn-gold !py-2 !text-xs">
            {busy && <Loader2 size={14} className="animate-spin" />}
            {lang === 'ar' ? 'حفظ' : 'Save'}
          </button>
          {editId && (
            <button type="button" onClick={() => { setEditId(null); setForm({ ...emptySlide }); }} className="btn-outline !py-2 !text-xs">
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {slides.map((s) => (
          <div key={s.id} className="card-dark flex flex-wrap items-center gap-4 p-4">
            <img src={s.image_url} alt="" className="h-14 w-24 rounded-lg border border-navy-700 object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{lang === 'ar' ? s.title_ar : s.title_en}</p>
              <p className="truncate text-[11px] text-silver-500" dir="ltr">{s.link_url}</p>
            </div>
            <button onClick={() => toggle(s)} className={`rounded-full px-3 py-1 text-[10px] font-bold ${s.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-navy-700 text-silver-400'}`}>
              {s.is_active ? (lang === 'ar' ? 'معروضة' : 'Active') : lang === 'ar' ? 'مخفية' : 'Hidden'}
            </button>
            <button
              onClick={() => {
                setEditId(s.id);
                setForm({
                  title_ar: s.title_ar,
                  title_en: s.title_en,
                  subtitle_ar: s.subtitle_ar || '',
                  subtitle_en: s.subtitle_en || '',
                  image_url: s.image_url,
                  cta_label_ar: s.cta_label_ar,
                  cta_label_en: s.cta_label_en,
                  link_url: s.link_url,
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="rounded p-1.5 text-silver-400 hover:text-gold-400"
            >
              <span className="text-[11px] font-bold">{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
            </button>
            <button onClick={() => remove(s)} className="text-silver-500 hover:text-red-400">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
