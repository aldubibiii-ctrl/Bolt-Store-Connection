import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { useCart } from '@/contexts/CartContext';
import ProductCard from '@/components/ProductCard';
import { t } from '@/lib/i18n';
import type { Product } from '@/lib/types';
import { SALE_UNIT_AR } from '@/lib/types';
import { convertPrice, formatPrice, getProductImage } from '@/lib/utils';
import { ShoppingBag, Minus, Plus, Check, MessageCircle, ArrowRight, ArrowLeft, ShieldCheck, Truck, Tag, Boxes, Lock } from 'lucide-react';
import { useSettings } from '@/contexts/SettingsContext';
import { useAuth } from '@/contexts/AuthContext';
import { whatsappLink } from '@/lib/utils';
import PageTitle from '@/components/PageTitle';
import { trackRecentlyViewed } from '@/components/RecentlyViewed';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang, currency, currencies } = useApp();
  const { add } = useCart();
  const settings = useSettings();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const { merchantStatus } = useAuth();

  useEffect(() => {
    setProduct(null);
    setQty(1);
    setActiveImg(0);
    setRelated([]);
    // 'id' is a uuid column: only include the id branch when the slug is a valid uuid,
    // otherwise Postgres rejects the whole OR with 22P02
    supabase
      .rpc('get_product_by_slug', { p_slug: slug || '' })
      .maybeSingle()
      .then(({ data }) => {
        const row = data as unknown as Product | null;
        if (!row || row.status !== 'published') {
          setNotFound(true);
          return;
        }
        setProduct(row);
        trackRecentlyViewed(row.id);
        if (row.category_id) {
          supabase
            .rpc('get_products_for_catalog', {
              p_category_id: row.category_id,
              p_subcategory_id: null,
              p_search: null,
              p_limit: 5,
              p_offset: 0,
            })
            .then(({ data: rel }) =>
              setRelated(((rel as unknown as Product[]) || []).filter((p) => p.id !== row.id).slice(0, 4))
            );
        }
      });
  }, [slug]);

  if (notFound) {
    return (
      <div className="container-emp py-24 text-center">
        <p className="mb-6 text-sm text-silver-400">{t('noProducts', lang)}</p>
        <Link to="/products" className="btn-gold">{t('products', lang)}</Link>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container-emp py-16">
        <div className="card-dark aspect-[16/9] animate-pulse" />
      </div>
    );
  }

  const name = lang === 'ar' ? product.name_ar : product.name_en;
  const desc = lang === 'ar' ? product.desc_ar : product.desc_en;
  const price = currency ? convertPrice(product, currencies, currency.code) : null;
  const hasDiscount =
    product.compare_at_price != null && product.price != null && product.compare_at_price > product.price;
  const images = product.images?.length ? product.images : [];
  const waMsg = lang === 'ar' ? `مرحباً، أود الاستفسار عن: ${product.name_ar}` : `Hello, I would like to ask about: ${product.name_en}`;
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const lineTotal = price != null ? price * qty : null;

  const isApproved = merchantStatus === 'approved' || merchantStatus === 'admin';
  const convertUsd = (v: number | null | undefined) =>
    v != null && currency ? v * currency.rate : null;
  const wholesaleRows: { label: string; value: number | null; unit: string }[] = [
    { label: lang === 'ar' ? 'سعر الجملة (قطعة)' : 'Wholesale (piece)', value: convertUsd(product.wholesale_price), unit: lang === 'ar' ? 'قطعة' : 'pc' },
    { label: lang === 'ar' ? 'سعر الكرتون' : 'Carton', value: convertUsd(product.carton_price), unit: lang === 'ar' ? 'كرتون' : 'carton' },
    { label: lang === 'ar' ? 'سعر الدستة' : 'Dozen', value: convertUsd(product.dozen_price), unit: lang === 'ar' ? 'دستة' : 'dozen' },
    { label: lang === 'ar' ? 'سعر الكمية الكبيرة' : 'Bulk', value: convertUsd(product.bulk_price), unit: lang === 'ar' ? 'كمية' : 'bulk' },
  ].filter((r) => r.value != null) as { label: string; value: number; unit: string }[];
  const hasWholesaleData = product.wholesale_price != null || product.carton_price != null || product.dozen_price != null || product.bulk_price != null;

  const handleAdd = () => {
    if (!currency || price == null) return;
    add({
      productId: product.id,
      qty,
      price,
      name_ar: product.name_ar,
      name_en: product.name_en,
      image: getProductImage(product),
      sku: product.sku,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="container-emp py-10">
      <PageTitle titleKey={name} fallback={`${name} | AL'AZRAQ CAR ACCESSORIES`} />
      <button
        onClick={() => (window.history.length > 1 ? window.history.back() : undefined)}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900/60 px-3.5 py-2 text-xs font-bold text-silver-300 transition hover:border-gold-500/50 hover:text-gold-400"
      >
        <BackArrow size={14} />
        {lang === 'ar' ? 'رجوع' : 'Back'}
      </button>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="card-dark mb-3 aspect-[4/3] overflow-hidden">
            {images.length > 0 ? (
              <img src={images[activeImg]} alt={name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-navy-500">
                <ShoppingBag size={48} />
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImg(i)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                    activeImg === i ? 'border-gold-500' : 'border-navy-700 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {product.is_sample && (
            <div className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">
              {t('sampleProduct', lang)}
            </div>
          )}
          <h1 className="mb-3 text-2xl font-extrabold leading-9 text-white sm:text-3xl">{name}</h1>

          <div className="mb-5 rounded-xl border border-gold-500/25 bg-gradient-to-b from-navy-900/80 to-navy-950/60 p-4 sm:p-5">
            {price != null && currency ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="gold-text text-4xl font-black tracking-tight">{formatPrice(price, currency)}</span>
                {hasDiscount && (
                  <span className="text-base text-silver-500 line-through">
                    {formatPrice(product.compare_at_price! * currency.rate, currency)}
                  </span>
                )}
                {hasDiscount && product.compare_at_price && product.price && (
                  <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-red-300">
                    {lang === 'ar'
                      ? `وفّر ${Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)}%`
                      : `Save ${Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)}%`}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-lg font-bold text-silver-400">{t('priceOnRequest', lang)}</span>
            )}
            {lineTotal != null && qty > 1 && currency && (
              <p className="mt-1.5 text-xs font-bold text-silver-300">
                {lang === 'ar' ? `الإجمالي لـ ${qty} قطع: ` : `Total for ${qty}: `}
                <span className="text-gold-400">{formatPrice(lineTotal, currency)}</span>
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-navy-700/70 pt-3 text-[11px] font-bold text-silver-300">
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-gold-400" />
                {lang === 'ar' ? 'ضمان على التركيب' : 'Installation warranty'}
              </span>
              <span className="flex items-center gap-1.5">
                <Truck size={13} className="text-gold-400" />
                {lang === 'ar' ? 'شحن لكل المحافظات' : 'Nationwide shipping'}
              </span>
            </div>
          </div>

          {hasWholesaleData && isApproved && wholesaleRows.length > 0 && (
            <div className="mb-6 rounded-xl border border-orange-300 bg-orange-50 p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-orange-700">
                <Boxes size={15} />
                {lang === 'ar' ? 'أسعار الجملة (للتجار المعتمدين)' : 'Wholesale prices (approved merchants)'}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {wholesaleRows.map((r) => (
                  <div key={r.label} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs">
                    <span className="font-bold text-azraq-700">{r.label}</span>
                    <span className="font-extrabold text-orange-600">
                      {r.value != null && currency ? formatPrice(r.value, currency) : r.value} {currency ? (lang === 'ar' ? currency.name_ar : currency.name_en) : 'USD'}
                    </span>
                  </div>
                ))}
              </div>
              {product.moq != null && product.moq > 1 && (
                <p className="mt-2.5 text-[11px] font-bold text-orange-700">
                  {lang === 'ar' ? `الحد الأدنى للطلب: ${product.moq} ${SALE_UNIT_AR[product.sale_unit || 'piece'] || product.sale_unit}` : `Minimum order: ${product.moq} ${product.sale_unit || 'piece'}`}
                </p>
              )}
              {product.bulk_tiers && product.bulk_tiers.length > 0 && (
                <div className="mt-2 space-y-1">
                  {product.bulk_tiers.map((tier, i) => {
                    const tierPrice = convertUsd(tier.unit_price);
                    return (
                      <p key={i} className="text-[11px] text-azraq-600">
                        {lang === 'ar' ? `من ${tier.min_qty} قطعة: ` : `From ${tier.min_qty} pcs: `}
                        <span className="font-extrabold text-orange-600">
                          {tierPrice != null && currency ? `${formatPrice(tierPrice, currency)} ${lang === 'ar' ? currency.name_ar : currency.name_en}` : `${tier.unit_price}`}
                        </span>
                      </p>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!isApproved && hasWholesaleData && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-azraq-100 bg-azraq-50 p-4">
              <Lock size={16} className="shrink-0 text-azraq-500" />
              <p className="text-xs leading-6 text-azraq-700">
                {lang === 'ar'
                  ? 'هذا المنتج يحتوي أسعار جملة خاصة بالتجار المعتمدين. سجّل كتاجر ليصلك العرض الكامل.'
                  : 'Wholesale prices are visible to approved merchants only. Register as a merchant to see them.'}
              </p>
              <Link to="/merchant" className="btn-gold shrink-0 !px-3 !py-2 text-[11px]">
                {lang === 'ar' ? 'سجّل كتاجر' : 'Register'}
              </Link>
            </div>
          )}

          <div className="mb-6 space-y-2 rounded-xl border border-navy-700/70 bg-navy-900/40 p-4 text-xs text-silver-300">
            <p className="flex items-center gap-2">
              <Tag size={13} className="shrink-0 text-gold-400" />
              <span className="font-bold text-silver-400">{t('sku', lang)}:</span> <span dir="ltr">{product.sku || '—'}</span>
            </p>
            {product.brand && (
              <p className="flex items-center gap-2">
                <Tag size={13} className="shrink-0 text-gold-400" />
                <span className="font-bold text-silver-400">{t('brand', lang)}:</span> {product.brand}
              </p>
            )}
            {product.manufacturer && (
              <p className="flex items-center gap-2">
                <Tag size={13} className="shrink-0 text-gold-400" />
                <span className="font-bold text-silver-400">{t('manufacturer', lang)}:</span> {product.manufacturer}
              </p>
            )}
            <p className="flex items-center gap-2">
              <Check size={13} className={`shrink-0 ${product.is_available && product.stock > 0 ? 'text-emerald-400' : 'text-red-400'}`} />
              <span className="font-bold text-silver-400">{t('inStock', lang)}:</span>{' '}
              {product.is_available && product.stock > 0 ? `${t('inStock', lang)} (${product.stock})` : t('outOfStock', lang)}
            </p>
          </div>

          {desc && <p className="mb-6 whitespace-pre-line text-sm leading-7 text-silver-300">{desc}</p>}

          {product.compatible_models && (
            <div className="mb-6">
              <h3 className="mb-2 text-sm font-extrabold text-gold-400">{t('compatibleModels', lang)}</h3>
              <p className="text-sm text-silver-300">{product.compatible_models}</p>
            </div>
          )}

          {product.specs && product.specs.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-2 text-sm font-extrabold text-gold-400">{t('specs', lang)}</h3>
              <ul className="space-y-1.5 text-sm text-silver-300">
                {product.specs.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={14} className="mt-1 shrink-0 text-gold-500" />
                    <span>{lang === 'ar' ? s.ar : s.en}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-lg border border-navy-600">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-2.5 text-silver-300 hover:text-gold-400" aria-label="minus">
                <Minus size={14} />
              </button>
              <span className="w-10 text-center text-sm font-bold text-white">{qty}</span>
              <button onClick={() => setQty(qty + 1)} className="p-2.5 text-silver-300 hover:text-gold-400" aria-label="plus">
                <Plus size={14} />
              </button>
            </div>
            <button onClick={handleAdd} disabled={price == null || !product.is_available} className="btn-gold flex-1 sm:flex-none">
              {added ? <Check size={16} /> : <ShoppingBag size={16} />}
              {added ? t('orderSuccess', lang) : t('addToCart', lang)}
            </button>
            <a href={whatsappLink(settings.whatsapp, waMsg)} target="_blank" rel="noreferrer" className="btn-outline">
              <MessageCircle size={16} />
              {t('whatsapp', lang)}
            </a>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="section-title mb-6">{t('relatedProducts', lang)}</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
