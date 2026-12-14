import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Printer, Loader2 } from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { supabase } from '@/lib/supabase';
import { useSettings } from '@/contexts/SettingsContext';
import { useApp } from '@/contexts/AppContext';
import type { Category, Product } from '@/lib/types';
import { getProductImage, FALLBACK_SETTINGS } from '@/lib/utils';
import { BRAND_NAME_AR, BRAND_NAME_EN, BRAND_ADDRESS_AR, BRAND_CONTACT_NUMBERS } from '@/lib/brand';

export default function CatalogPage() {
  const settings = useSettings();
  const { lang } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase
        .from('products')
        .select('id, sku, slug, name_ar, name_en, desc_ar, desc_en, category_id, subcategory_id, price, compare_at_price, fixed_currency, fixed_price, stock, is_available, brand, manufacturer, compatible_models, specs, images, source_url, vehicle_make, vehicle_model, vehicle_year, status, is_sample, sales_count, created_at, updated_at')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .range(0, 299),
    ]).then(([catRes, prodRes]) => {
      setCategories((catRes.data as Category[]) || []);
      setProducts((prodRes.data as Product[]) || []);
      setLoading(false);
    });
  }, []);

  const brandAr = settings.site_name_ar || BRAND_NAME_AR;
  const brandEn = settings.site_name_en || 'AL\'AZRAQ CAR ACCESSORIES';

  return (
    <div className="container-emp py-10">
      <PageTitle titleAr="كتالوج الجملة" titleEn="Wholesale Catalog" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:block">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-azraq-50">
            <BookOpen size={22} className="text-azraq-600" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-azraq-950">{lang === 'ar' ? 'كتالوج الجملة' : 'Wholesale Catalog'}</h1>
            <p className="text-xs text-azraq-500">{brandAr} — {brandEn}</p>
          </div>
        </div>
        <button onClick={() => window.print()} className="btn-gold inline-flex items-center gap-2">
          <Printer size={16} />
          {lang === 'ar' ? 'حفظ / طباعة PDF' : 'Save / Print PDF'}
        </button>
      </div>

      <div className="mb-6 hidden print:block">
        <p className="text-sm font-bold">{brandAr} | {brandEn}</p>
        <p className="text-xs">{lang === 'ar' ? settings.address_ar : settings.address_en || BRAND_ADDRESS_AR}</p>
        <p className="text-xs" dir="ltr">{BRAND_CONTACT_NUMBERS.join(' • ')}</p>
        <hr className="my-3" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 size={28} className="animate-spin text-azraq-500" /></div>
      ) : (
        <div className="space-y-10">
          {categories.map((cat) => {
            const catProducts = products.filter((p) => p.category_id === cat.id);
            if (catProducts.length === 0) return null;
            return (
              <section key={cat.id} className="catalog-section">
                <h2 className="mb-4 border-b-2 border-orange-500 pb-2 text-base font-extrabold text-azraq-900">
                  {cat.name_ar} <span className="text-xs font-bold text-azraq-400" dir="ltr">{cat.name_en}</span>
                  <span className="ms-2 text-[10px] font-bold text-azraq-400">({catProducts.length})</span>
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {catProducts.slice(0, 30).map((p) => (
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
                {catProducts.length > 30 && (
                  <p className="mt-2 text-[11px] font-bold text-azraq-400">
                    + {catProducts.length - 30} منتج إضافي في هذا القسم
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-10 text-center text-[11px] text-azraq-400">
        {lang === 'ar'
          ? `الأسعار قابلة للتغيير دون إشعار مسبق — للطلبات والاستفسار: ${settings.whatsapp || FALLBACK_SETTINGS.whatsapp}`
          : `Prices subject to change — orders & inquiries: ${settings.whatsapp || FALLBACK_SETTINGS.whatsapp}`}
      </p>

      <style>{`
        @media print {
          header, footer, aside { display: none !important; }
          .catalog-section { break-inside: avoid-page; }
        }
      `}</style>
    </div>
  );
}
