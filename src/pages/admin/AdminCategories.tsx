import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import type { Category, Subcategory } from '@/lib/types';
import { Plus, Trash2, Loader2, X } from 'lucide-react';

export default function AdminCategories() {
  const { lang } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [newCat, setNewCat] = useState({ name_ar: '', name_en: '', slug: '' });
  const [newSub, setNewSub] = useState({ category_id: '', name_ar: '', name_en: '', slug: '' });
  const [busy, setBusy] = useState(false);
  const [showSub, setShowSub] = useState<string | null>(null);

  const reload = () => {
    supabase.from('categories').select('*').order('sort_order').then(({ data }) => setCategories(data || []));
    supabase.from('subcategories').select('*').order('sort_order').then(({ data }) => setSubcategories(data || []));
  };

  useEffect(() => reload(), []);

  const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-') || `c-${Date.now()}`;

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.name_ar.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('categories').insert({
      slug: newCat.slug.trim() || slugify(newCat.name_en || newCat.name_ar),
      name_ar: newCat.name_ar.trim(),
      name_en: newCat.name_en.trim() || newCat.name_ar.trim(),
      sort_order: categories.length + 1,
    });
    if (error) alert(error.message);
    else {
      setNewCat({ name_ar: '', name_en: '', slug: '' });
      reload();
    }
    setBusy(false);
  };

  const addSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSub.category_id || !newSub.name_ar.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('subcategories').insert({
      category_id: newSub.category_id,
      slug: newSub.slug.trim() || slugify(newSub.name_en || newSub.name_ar),
      name_ar: newSub.name_ar.trim(),
      name_en: newSub.name_en.trim() || newSub.name_ar.trim(),
      sort_order: subcategories.length + 1,
    });
    if (error) alert(error.message);
    else {
      setNewSub({ category_id: '', name_ar: '', name_en: '', slug: '' });
      reload();
    }
    setBusy(false);
  };

  const updateField = async (table: 'categories' | 'subcategories', id: string, field: string, value: string | boolean) => {
    const { error } = await supabase.from(table).update({ [field]: value }).eq('id', id);
    if (error) alert(error.message);
    reload();
  };

  const remove = async (table: 'categories' | 'subcategories', id: string, name: string) => {
    if (!confirm(lang === 'ar' ? `حذف "${name}"؟` : `Delete "${name}"?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) alert(error.message);
    reload();
  };

  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold text-white">{lang === 'ar' ? 'الأقسام والتصنيفات' : 'Categories'}</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addCategory} className="card-dark h-fit p-5">
          <h2 className="mb-4 text-sm font-extrabold text-gold-400">{lang === 'ar' ? 'إضافة قسم رئيسي' : 'Add Category'}</h2>
          <div className="space-y-3">
            <input className="input-emp" placeholder={lang === 'ar' ? 'الاسم بالعربية *' : 'Arabic name *'} value={newCat.name_ar} onChange={(e) => setNewCat({ ...newCat, name_ar: e.target.value })} required />
            <input className="input-emp" placeholder={lang === 'ar' ? 'الاسم بالإنجليزية' : 'English name'} dir="ltr" value={newCat.name_en} onChange={(e) => setNewCat({ ...newCat, name_en: e.target.value })} />
            <button disabled={busy} className="btn-gold w-full !py-2 !text-xs">
              <Plus size={14} /> {lang === 'ar' ? 'إضافة' : 'Add'}
            </button>
          </div>
        </form>

        <form onSubmit={addSubcategory} className="card-dark h-fit p-5">
          <h2 className="mb-4 text-sm font-extrabold text-gold-400">{lang === 'ar' ? 'إضافة قسم فرعي' : 'Add Subcategory'}</h2>
          <div className="space-y-3">
            <select className="input-emp" value={newSub.category_id} onChange={(e) => setNewSub({ ...newSub, category_id: e.target.value })} required>
              <option value="">{lang === 'ar' ? 'اختر القسم الرئيسي *' : 'Select category *'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{lang === 'ar' ? c.name_ar : c.name_en}</option>
              ))}
            </select>
            <input className="input-emp" placeholder={lang === 'ar' ? 'الاسم بالعربية *' : 'Arabic name *'} value={newSub.name_ar} onChange={(e) => setNewSub({ ...newSub, name_ar: e.target.value })} required />
            <input className="input-emp" placeholder={lang === 'ar' ? 'الاسم بالإنجليزية' : 'English name'} dir="ltr" value={newSub.name_en} onChange={(e) => setNewSub({ ...newSub, name_en: e.target.value })} />
            <button disabled={busy} className="btn-gold w-full !py-2 !text-xs">
              <Plus size={14} /> {lang === 'ar' ? 'إضافة' : 'Add'}
            </button>
          </div>
        </form>
      </div>

      <div className="mt-8 space-y-3">
        {categories.map((c) => (
          <div key={c.id} className="card-dark p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="input-emp !w-44 !py-1.5 !text-xs"
                value={lang === 'ar' ? c.name_ar : c.name_en}
                onChange={(e) => updateField('categories', c.id, lang === 'ar' ? 'name_ar' : 'name_en', e.target.value)}
              />
              <input className="input-emp !w-32 !py-1.5 !text-xs" dir="ltr" defaultValue={c.slug} onBlur={(e) => updateField('categories', c.id, 'slug', e.target.value)} />
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-silver-400">
                <input type="checkbox" checked={c.is_active} onChange={(e) => updateField('categories', c.id, 'is_active', e.target.checked)} />
                {lang === 'ar' ? 'مفعل' : 'Active'}
              </label>
              <button
                onClick={() => setShowSub(showSub === c.id ? null : c.id)}
                className="text-[11px] font-bold text-gold-400 hover:text-gold-300"
              >
                {lang === 'ar' ? 'الأقسام الفرعية' : 'Subcategories'} ({subcategories.filter((s) => s.category_id === c.id).length})
              </button>
              <button onClick={() => remove('categories', c.id, lang === 'ar' ? c.name_ar : c.name_en)} className="ms-auto text-silver-500 hover:text-red-400">
                <Trash2 size={15} />
              </button>
            </div>

            {showSub === c.id && (
              <div className="mt-4 space-y-2 border-t border-navy-800 pt-4">
                {subcategories.filter((s) => s.category_id === c.id).map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      className="input-emp !w-40 !py-1 !text-[11px]"
                      value={lang === 'ar' ? s.name_ar : s.name_en}
                      onChange={(e) => updateField('subcategories', s.id, lang === 'ar' ? 'name_ar' : 'name_en', e.target.value)}
                    />
                    <label className="flex items-center gap-1 text-[10px] text-silver-400">
                      <input type="checkbox" checked={s.is_active} onChange={(e) => updateField('subcategories', s.id, 'is_active', e.target.checked)} />
                      {lang === 'ar' ? 'مفعل' : 'Active'}
                    </label>
                    <button onClick={() => remove('subcategories', s.id, lang === 'ar' ? s.name_ar : s.name_en)} className="text-silver-500 hover:text-red-400">
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
