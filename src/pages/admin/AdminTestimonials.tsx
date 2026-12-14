import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import type { Testimonial } from '@/lib/types';
import { Plus, Trash2, Loader2 } from 'lucide-react';

export default function AdminTestimonials() {
  const { lang } = useApp();
  const [items, setItems] = useState<Testimonial[]>([]);
  const [form, setForm] = useState({ customer_name: '', text_ar: '', text_en: '', rating: 5 });
  const [busy, setBusy] = useState(false);

  const load = () => {
    supabase.from('testimonials').select('*').order('sort_order').then(({ data }) => setItems(data || []));
  };

  useEffect(() => load(), []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.text_ar.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('testimonials').insert({
      customer_name: form.customer_name.trim(),
      text_ar: form.text_ar.trim(),
      text_en: form.text_en.trim() || form.text_ar.trim(),
      rating: form.rating,
      sort_order: items.length + 1,
    });
    if (error) alert(error.message);
    else {
      setForm({ customer_name: '', text_ar: '', text_en: '', rating: 5 });
      load();
    }
    setBusy(false);
  };

  const remove = async (id: string) => {
    if (!confirm(lang === 'ar' ? 'حذف هذه المراجعة؟' : 'Delete this review?')) return;
    const { error } = await supabase.from('testimonials').delete().eq('id', id);
    if (error) alert(error.message);
    load();
  };

  const toggle = async (t: Testimonial) => {
    const { error } = await supabase.from('testimonials').update({ is_active: !t.is_active }).eq('id', t.id);
    if (error) alert(error.message);
    load();
  };

  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold text-white">{lang === 'ar' ? 'آراء العملاء' : 'Testimonials'}</h1>

      <form onSubmit={add} className="card-dark mb-6 p-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <input className="input-emp" placeholder={lang === 'ar' ? 'اسم العميل *' : 'Customer name *'} value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required />
          <input className="input-emp sm:col-span-2" placeholder={lang === 'ar' ? 'نص المراجعة (عربي) *' : 'Review text (Arabic) *'} value={form.text_ar} onChange={(e) => setForm({ ...form, text_ar: e.target.value })} required />
          <input className="input-emp" placeholder={lang === 'ar' ? 'نص المراجعة (إنجليزي)' : 'Review (English)'} dir="ltr" value={form.text_en} onChange={(e) => setForm({ ...form, text_en: e.target.value })} />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <select className="input-emp !w-24 !py-2 !text-xs" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
            {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} ★</option>)}
          </select>
          <button disabled={busy} className="btn-gold !py-2 !text-xs ms-auto">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            {lang === 'ar' ? 'إضافة' : 'Add'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {items.map((t) => (
          <div key={t.id} className="card-dark flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white">{t.customer_name} · {t.rating} ★</p>
              <p className="truncate text-[11px] text-silver-400">{lang === 'ar' ? t.text_ar : t.text_en}</p>
            </div>
            <button onClick={() => toggle(t)} className={`rounded-full px-3 py-1 text-[10px] font-bold ${t.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-navy-700 text-silver-400'}`}>
              {t.is_active ? (lang === 'ar' ? 'معروضة' : 'Active') : lang === 'ar' ? 'مخفية' : 'Hidden'}
            </button>
            <button onClick={() => remove(t.id)} className="text-silver-500 hover:text-red-400">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
