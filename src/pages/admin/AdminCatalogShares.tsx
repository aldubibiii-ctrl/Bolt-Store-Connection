import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { Link, Copy, Trash2, Loader2, Check, Plus, X } from 'lucide-react';

interface CatalogShare {
  id: string;
  token: string;
  title: string | null;
  product_ids: string[];
  created_at: string;
  expires_at: string | null;
}

/**
 * Owner tool for creating shareable catalog links: pick products (search +
 * select), save the list, and copy the public /catalog/s/<token> URL.
 */
export default function AdminCatalogShares() {
  const { lang } = useApp();
  const ar = lang === 'ar';
  const [shares, setShares] = useState<CatalogShare[]>([]);
  const [products, setProducts] = useState<{ id: string; name_ar: string; sku: string | null }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    supabase
      .from('catalog_shares')
      .select('id, token, title, product_ids, created_at, expires_at')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => setShares((data as unknown as CatalogShare[]) || []));
  };

  useEffect(() => {
    load();
    supabase.rpc('get_admin_products', { p_limit: 1000, p_offset: 0 }).then(({ data }) =>
      setProducts(((data as unknown as { id: string; name_ar: string; sku: string | null }[]) || [])
        .map((p) => ({ id: p.id, name_ar: p.name_ar, sku: p.sku })))
    );
  }, []);

  const showMsg = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const createShare = async () => {
    if (selected.size === 0) {
      showMsg(ar ? 'اختر منتجاً واحداً على الأقل' : 'Select at least one product');
      return;
    }
    setCreating(true);
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const { error } = await supabase.from('catalog_shares').insert({
      token,
      title: title.trim() || null,
      product_ids: Array.from(selected),
    });
    setCreating(false);
    if (error) {
      showMsg(error.message);
      return;
    }
    setTitle('');
    setSelected(new Set());
    load();
    showMsg(ar ? 'تم إنشاء الرابط' : 'Link created');
  };

  const remove = async (id: string) => {
    if (!confirm(ar ? 'حذف هذا الرابط؟' : 'Delete this link?')) return;
    await supabase.from('catalog_shares').delete().eq('id', id);
    load();
  };

  const copyLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/catalog/s/${token}`);
      setCopied(token);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const filtered = products.filter(
    (p) => !search || p.name_ar.includes(search) || (p.sku || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold text-white">{ar ? 'روابط الكتالوج المشترك' : 'Shared Catalog Links'}</h2>
        <p className="text-xs text-silver-400">
          {ar ? 'أنشئ رابطاً بقائمة منتجات مختارة وشاركه مع تاجر عبر واتساب — يفتح للجميع ويعرض أسعار الجملة للمعتمدين فقط.' : 'Create a link with a selected product list and share it with a merchant — opens for everyone, wholesale prices for approved merchants only.'}
        </p>
      </div>

      {msg && <p className="rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">{msg}</p>}

      <div className="card-dark space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label className="label-emp">{ar ? 'عنوان القائمة (اختياري)' : 'List title (optional)'}</label>
            <input className="input-emp !py-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={ar ? 'مثال: عرض تجهيزات محلات صنعاء' : 'e.g. Sanaa shops offer'} />
          </div>
          <div className="min-w-56 flex-1">
            <label className="label-emp">{ar ? 'بحث في المنتجات' : 'Search products'}</label>
            <input className="input-emp !py-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ar ? 'اسم أو SKU...' : 'name or SKU...'} />
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto rounded-lg border border-navy-700/60">
          {filtered.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-2.5 border-b border-navy-800/60 px-3 py-2 text-xs text-silver-200 last:border-0 hover:bg-navy-900/60">
              <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-gold-500" />
              <span className="font-bold">{p.name_ar}</span>
              <span className="text-silver-500" dir="ltr">{p.sku || ''}</span>
            </label>
          ))}
          {filtered.length === 0 && <p className="p-4 text-center text-xs text-silver-500">{ar ? 'لا نتائج' : 'No results'}</p>}
        </div>

        <div className="flex items-center gap-3">
          <button onClick={createShare} disabled={creating} className="btn-gold !py-2 text-xs">
            {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            {ar ? `إنشاء رابط (${selected.size} منتج)` : `Create link (${selected.size} products)`}
          </button>
          {selected.size > 0 && (
            <button onClick={() => setSelected(new Set())} className="btn-outline !py-2 text-xs">
              <X size={13} /> {ar ? 'إلغاء التحديد' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {shares.map((s) => (
          <div key={s.id} className="card-dark flex flex-wrap items-center gap-3 p-4">
            <Link size={16} className="shrink-0 text-gold-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-white">{s.title || (ar ? 'قائمة منتجات' : 'Product list')}</p>
              <p className="truncate text-[11px] text-silver-500" dir="ltr">/catalog/s/{s.token}</p>
              <p className="text-[10px] text-silver-600">{s.product_ids?.length || 0} {ar ? 'منتج —' : 'products —'} {new Date(s.created_at).toLocaleDateString(ar ? 'ar' : 'en')}</p>
            </div>
            <button onClick={() => copyLink(s.token)} className="btn-outline !py-1.5 text-xs">
              {copied === s.token ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              {copied === s.token ? (ar ? 'تم' : 'Copied') : (ar ? 'نسخ' : 'Copy')}
            </button>
            <a href={`/catalog/s/${s.token}`} target="_blank" rel="noreferrer" className="btn-outline !py-1.5 text-xs">
              {ar ? 'فتح' : 'Open'}
            </a>
            <button onClick={() => remove(s.id)} className="btn-outline !py-1.5 text-xs !text-red-400 hover:!border-red-500">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        {shares.length === 0 && (
          <p className="card-dark p-8 text-center text-xs text-silver-500">{ar ? 'لا توجد روابط بعد' : 'No links yet'}</p>
        )}
      </div>
    </div>
  );
}
