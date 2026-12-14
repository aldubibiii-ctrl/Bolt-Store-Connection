import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Printer, Loader2, LinkIcon, Copy, Check } from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { supabase } from '@/lib/supabase';
import { useSettings } from '@/contexts/SettingsContext';
import { useApp } from '@/contexts/AppContext';
import type { Product } from '@/lib/types';
import { getProductImage } from '@/lib/utils';
import { BRAND_NAME_AR, BRAND_NAME_EN, BRAND_ADDRESS_AR, BRAND_CONTACT_NUMBERS } from '@/lib/brand';

/**
 * Opens a shareable wholesale-catalog link: /catalog/s/<token>.
 * The token row (catalog_shares) holds the ordered product ids; products are
 * loaded through the masked catalog RPC so wholesale tiers still show only
 * to approved merchants viewing the link.
 */
export default function SharedCatalogPage() {
  const { token } = useParams<{ token: string }>();
  const settings = useSettings();
  const { lang } = useApp();
  const ar = lang === 'ar';
  const [title, setTitle] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) {
      setInvalid(true);
      setLoading(false);
      return;
    }
    (async () => {
      const { data: share, error: shareError } = await supabase
        .rpc('get_catalog_share_by_token', { p_token: token })
        .maybeSingle();
      if (shareError) {
        setInvalid(true);
        setLoading(false);
        return;
      }
      if (!share || (share.expires_at && new Date(share.expires_at) < new Date())) {
        setInvalid(true);
        setLoading(false);
        return;
      }
      setTitle(share.title || '');
      const ids = Array.isArray(share.product_ids) ? (share.product_ids as string[]) : [];
      if (ids.length === 0) {
        setLoading(false);
        return;
      }
      // Load each id through the public masked RPC, preserving the saved order.
      const rows = await Promise.all(
        ids.slice(0, 200).map((id) =>
          supabase.rpc('get_product_by_slug', { p_slug: id }).maybeSingle()
        )
      );
      const list = rows
        .map((r) => r.data as unknown as Product | null)
        .filter((p): p is Product => !!p && p.status === 'published');
      setProducts(list);
      setLoading(false);
    })();
  }, [token]);

  const brandAr = settings.site_name_ar || BRAND_NAME_AR;
  const brandEn = settings.site_name_en || BRAND_NAME_EN;
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  if (invalid) {
    return (
      <div className="container-emp py-24 text-center">
        <LinkIcon size={36} className="mx-auto mb-4 text-azraq-300" />
        <p className="mb-6 text-sm font-bold text-azraq-700">
          {ar ? 'هذا الرابط غير صالح أو منتهي الصلاحية' : 'This link is invalid or has expired'}
        </p>
        <Link to="/catalog" className="btn-gold">{ar ? 'الكتالوج العام' : 'Public Catalog'}</Link>
      </div>
    );
  }

  return (
    <div className="container-emp py-10">
      <PageTitle titleAr={title || 'قائمة منتجات مشتركة'} titleEn={title || 'Shared Product List'} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:block">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-azraq-50">
            <BookOpen size={22} className="text-azraq-600" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-azraq-950">{title || (ar ? 'قائمة منتجات مشتركة' : 'Shared Product List')}</h1>
            <p className="text-xs text-azraq-500">{brandAr} — {brandEn}</p>
          </div>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={copyLink} className="btn-outline inline-flex items-center gap-2 !text-azraq-700 hover:!border-orange-400">
            {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
            {copied ? (ar ? 'تم النسخ' : 'Copied') : (ar ? 'نسخ الرابط' : 'Copy link')}
          </button>
          <button onClick={() => window.print()} className="btn-gold inline-flex items-center gap-2">
            <Printer size={16} />
            {ar ? 'حفظ / طباعة PDF' : 'Save / Print PDF'}
          </button>
        </div>
      </div>

      <div className="mb-6 hidden print:block">
        <p className="text-sm font-bold">{brandAr} | {brandEn}</p>
        <p className="text-xs">{ar ? settings.address_ar : settings.address_en || BRAND_ADDRESS_AR}</p>
        <p className="text-xs" dir="ltr">{BRAND_CONTACT_NUMBERS.join(' • ')}</p>
        <hr className="my-3" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 size={28} className="animate-spin text-azraq-500" /></div>
      ) : products.length === 0 ? (
        <p className="py-16 text-center text-sm font-bold text-azraq-500">{ar ? 'لا توجد منتجات في هذه القائمة' : 'No products in this list'}</p>
      ) : (
        <div className="space-y-3">
          {products.map((p) => (
            <Link
              key={p.id}
              to={`/product/${p.slug || p.id}`}
              className="flex items-center gap-3 rounded-xl border border-azraq-100 bg-white p-3 shadow-sm transition hover:border-orange-300 print:break-inside-avoid"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-azraq-50">
                {getProductImage(p) ? (
                  <img src={getProductImage(p)!} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-azraq-300">—</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold text-azraq-900">{p.name_ar}</p>
                <p className="truncate text-[10px] text-azraq-400" dir="ltr">{p.name_en}</p>
                <p className="mt-0.5 text-[10px] text-azraq-500" dir="ltr">{p.sku || ''}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-10 text-center text-[11px] text-azraq-400">
        {ar
          ? `الأسعار قابلة للتغيير دون إشعار مسبق — للطلبات والاستفسار: ${settings.whatsapp}`
          : `Prices subject to change — orders & inquiries: ${settings.whatsapp}`}
      </p>

      <style>{`
        @media print {
          header, footer, aside { display: none !important; }
        }
      `}</style>
    </div>
  );
}
