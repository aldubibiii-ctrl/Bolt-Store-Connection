import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageTitle from '@/components/PageTitle';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import ProductCard from '@/components/ProductCard';
import { t } from '@/lib/i18n';
import type { Category, Product, Subcategory } from '@/lib/types';
import { PackageSearch, SlidersHorizontal, Car, RotateCcw, ArrowRight, ArrowLeft } from 'lucide-react';

const VEHICLE_MAKES = ['Toyota', 'Nissan', 'Hyundai', 'Ford', 'Chevrolet', 'Lexus', 'Kia', 'Honda', 'Mazda', 'GMC'];
const VEHICLE_YEARS = Array.from({ length: 26 }, (_, i) => String(2026 - i));

export default function ProductsPage() {
  const { lang, currency, currencies } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const q = searchParams.get('q') || '';
  const categorySlug = searchParams.get('category') || '';
  const subSlug = searchParams.get('sub') || '';
  const brand = searchParams.get('brand') || '';
  const inStockOnly = searchParams.get('stock') === '1';
  const onSaleOnly = searchParams.get('sale') === '1';
  const carMake = searchParams.get('make') || '';
  const carModel = searchParams.get('model') || '';
  const carYear = searchParams.get('year') || '';
  const minPrice = searchParams.get('min') || '';
  const maxPrice = searchParams.get('max') || '';

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('subcategories').select('*').eq('is_active', true).order('sort_order'),
      supabase.rpc('get_products_for_catalog', {
        p_category_id: null,
        p_subcategory_id: null,
        p_search: q || null,
        p_limit: 200,
        p_offset: 0,
      }),
    ]).then(([cats, subs, prods]) => {
      setCategories(cats.data || []);
      setSubcategories(subs.data || []);
      setProducts(prods.data || []);
      setLoading(false);
    });
  }, [q]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'category') next.delete('sub');
    setSearchParams(next);
  };

  const filtered = useMemo(() => {
    let list = products;
    const cat = categories.find((c) => c.slug === categorySlug);
    if (cat) list = list.filter((p) => p.category_id === cat.id);
    if (subSlug) {
      const sub = subcategories.find((s) => s.slug === subSlug);
      if (sub) list = list.filter((p) => p.subcategory_id === sub.id);
    }
    if (brand) list = list.filter((p) => p.brand?.toLowerCase() === brand.toLowerCase());
    if (inStockOnly) list = list.filter((p) => p.is_available && p.stock > 0);
    if (onSaleOnly) list = list.filter((p) => p.compare_at_price != null && p.price != null && p.compare_at_price > p.price);
    if (carMake) list = list.filter((p) => p.vehicle_make?.toLowerCase().includes(carMake.toLowerCase()));
    if (carModel) list = list.filter((p) => p.vehicle_model?.toLowerCase().includes(carModel.toLowerCase()));
    if (carYear) list = list.filter((p) => !p.vehicle_year || p.vehicle_year.includes(carYear));
    if (minPrice && currency) {
      const minUsd = Number(minPrice) / currency.rate;
      list = list.filter((p) => p.price != null && p.price >= minUsd);
    }
    if (maxPrice && currency) {
      const maxUsd = Number(maxPrice) / currency.rate;
      list = list.filter((p) => p.price != null && p.price <= maxUsd);
    }
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(
        (p) =>
          p.name_ar.includes(q) ||
          p.name_en.toLowerCase().includes(ql) ||
          (p.brand || '').toLowerCase().includes(ql) ||
          (p.sku || '').toLowerCase().includes(ql) ||
          (p.vehicle_make || '').toLowerCase().includes(ql) ||
          (p.vehicle_model || '').toLowerCase().includes(ql) ||
          (p.compatible_models || '').toLowerCase().includes(ql)
      );
    }
    return list;
  }, [products, categories, subcategories, q, categorySlug, subSlug, brand, inStockOnly, onSaleOnly, carMake, carModel, carYear, minPrice, maxPrice, currency]);

  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))) as string[],
    [products]
  );

  const filteredSubs = categorySlug
    ? subcategories.filter((s) => s.category_id === categories.find((c) => c.slug === categorySlug)?.id)
    : [];

  const activeFilterCount =
    (brand ? 1 : 0) + (inStockOnly ? 1 : 0) + (onSaleOnly ? 1 : 0) + (carMake ? 1 : 0) + (carModel ? 1 : 0) + (carYear ? 1 : 0) + (minPrice ? 1 : 0) + (maxPrice ? 1 : 0);

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (categorySlug) next.set('category', categorySlug);
    if (subSlug) next.set('sub', subSlug);
    setSearchParams(next);
  };

  return (
    <div className="container-emp py-10">
      <PageTitle titleKey={lang === 'ar' ? 'المنتجات' : 'Products'} fallback="Products | AL'AZRAQ CAR ACCESSORIES" />
      <button
        onClick={() => (window.history.length > 1 ? window.history.back() : undefined)}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900/60 px-3.5 py-2 text-xs font-bold text-silver-300 transition hover:border-gold-500/50 hover:text-gold-400"
      >
        {lang === 'ar' ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
        {lang === 'ar' ? 'رجوع' : 'Back'}
      </button>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="section-title">{t('products', lang)}</h1>
        <span className="text-xs text-silver-500">{filtered.length} {lang === 'ar' ? 'منتج' : 'items'}</span>
        <button onClick={() => setShowFilters(!showFilters)} className="btn-dark ms-auto !py-2 !text-xs lg:hidden">
          <SlidersHorizontal size={14} />
          {lang === 'ar' ? 'الفلاتر' : 'Filters'} {activeFilterCount > 0 && `(${activeFilterCount})`}
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <button
          onClick={() => setParam('category', '')}
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
            !categorySlug ? 'bg-gold-500 text-navy-950' : 'border border-navy-600 text-silver-300 hover:border-gold-500/50'
          }`}
        >
          {t('allSubcategories', lang)}
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setParam('category', c.slug)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              categorySlug === c.slug ? 'bg-gold-500 text-navy-950' : 'border border-navy-600 text-silver-300 hover:border-gold-500/50'
            }`}
          >
            {lang === 'ar' ? c.name_ar : c.name_en}
          </button>
        ))}
      </div>

      {filteredSubs.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            onClick={() => setParam('sub', '')}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              !subSlug ? 'bg-navy-700 text-gold-300' : 'border border-navy-700 text-silver-400 hover:border-gold-500/40'
            }`}
          >
            {t('allSubcategories', lang)}
          </button>
          {filteredSubs.map((s) => (
            <button
              key={s.id}
              onClick={() => setParam('sub', s.slug)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                subSlug === s.slug ? 'bg-navy-700 text-gold-300' : 'border border-navy-700 text-silver-400 hover:border-gold-500/40'
              }`}
            >
              {lang === 'ar' ? s.name_ar : s.name_en}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Filters sidebar */}
        <aside className={`${showFilters ? 'block' : 'hidden'} card-dark h-fit space-y-5 p-5 lg:sticky lg:top-28 lg:block`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-gold-400">
              <SlidersHorizontal size={15} />
              {lang === 'ar' ? 'فلترة النتائج' : 'Filters'}
            </h2>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="flex items-center gap-1 text-[11px] font-bold text-silver-400 hover:text-gold-300">
                <RotateCcw size={11} />
                {lang === 'ar' ? 'إعادة' : 'Reset'}
              </button>
            )}
          </div>

          {/* Choose your car */}
          <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold text-gold-300">
              <Car size={14} />
              {lang === 'ar' ? 'اختر سيارتك' : 'Choose Your Car'}
            </h3>
            <div className="space-y-2">
              <select className="input-emp !py-1.5 !text-xs" value={carMake} onChange={(e) => setParam('make', e.target.value)}>
                <option value="">{lang === 'ar' ? 'الشركة المصنعة' : 'Make'}</option>
                {VEHICLE_MAKES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <input
                className="input-emp !py-1.5 !text-xs"
                placeholder={lang === 'ar' ? 'الموديل (مثال: Camry)' : 'Model (e.g. Camry)'}
                dir="ltr"
                value={carModel}
                onChange={(e) => setParam('model', e.target.value)}
              />
              <select className="input-emp !py-1.5 !text-xs" value={carYear} onChange={(e) => setParam('year', e.target.value)}>
                <option value="">{lang === 'ar' ? 'سنة الصنع' : 'Year'}</option>
                {VEHICLE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="label-emp">{lang === 'ar' ? 'الماركة' : 'Brand'}</label>
            <select className="input-emp !py-2 !text-xs" value={brand} onChange={(e) => setParam('brand', e.target.value)}>
              <option value="">{lang === 'ar' ? 'الكل' : 'All brands'}</option>
              {brands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          <div>
            <label className="label-emp">
              {lang === 'ar' ? 'السعر' : 'Price'}
            </label>
            <div className="flex items-center gap-2">
              <input type="number" min="0" placeholder={lang === 'ar' ? 'من' : 'Min'} className="input-emp !py-1.5 !text-xs" value={minPrice} onChange={(e) => setParam('min', e.target.value)} />
              <span className="text-silver-600">—</span>
              <input type="number" min="0" placeholder={lang === 'ar' ? 'إلى' : 'Max'} className="input-emp !py-1.5 !text-xs" value={maxPrice} onChange={(e) => setParam('max', e.target.value)} />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-navy-800 pt-4">
            <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
              <input type="checkbox" checked={inStockOnly} onChange={(e) => setParam('stock', e.target.checked ? '1' : '')} />
              {lang === 'ar' ? 'المتوفر فقط' : 'In stock only'}
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
              <input type="checkbox" checked={onSaleOnly} onChange={(e) => setParam('sale', e.target.checked ? '1' : '')} />
              {lang === 'ar' ? 'عليه خصم فقط' : 'On sale only'}
            </label>
          </div>
        </aside>

        {/* Products grid */}
        <div>
          {loading ? (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="card-dark aspect-[4/5] animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="card-dark flex flex-col items-center gap-3 py-20 text-center">
              <PackageSearch size={48} className="text-navy-500" />
              <p className="text-sm text-silver-400">{t('noProducts', lang)}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
