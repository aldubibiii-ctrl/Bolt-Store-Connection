import { Link } from 'react-router-dom';
import type { Product } from '@/lib/types';
import { useApp } from '@/contexts/AppContext';
import { useCart } from '@/contexts/CartContext';
import { convertPrice, formatPrice, getProductImage } from '@/lib/utils';
import { t } from '@/lib/i18n';
import { ShoppingBag, Eye, Truck } from 'lucide-react';

const NEW_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export default function ProductCard({ product }: { product: Product }) {
  const { lang, currency, currencies } = useApp();
  const { add } = useCart();
  const name = lang === 'ar' ? product.name_ar : product.name_en;
  const img = getProductImage(product);
  const usd = currencies.find((c) => c.is_base);

  const price = currency ? convertPrice(product, currencies, currency.code) : null;
  const hasDiscount = product.compare_at_price != null && product.price != null && product.compare_at_price > product.price;
  const discountPct =
    hasDiscount && product.compare_at_price && product.price
      ? Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)
      : 0;

  const isNew = Date.now() - new Date(product.created_at).getTime() < NEW_WINDOW_MS;
  const isBestSeller = product.sales_count > 0;
  const inStock = product.is_available && product.stock > 0;

  const handleAdd = () => {
    if (!currency || price == null) return;
    add({
      productId: product.id,
      qty: 1,
      price,
      name_ar: product.name_ar,
      name_en: product.name_en,
      image: img,
      sku: product.sku,
    });
  };

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-azraq-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg hover:shadow-orange-500/10">
      {/* Badges */}
      <div className="absolute start-3 top-3 z-10 flex flex-col gap-1.5">
        {discountPct > 0 && (
          <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
            {lang === 'ar' ? `عرض -${discountPct}%` : `-${discountPct}% OFF`}
          </span>
        )}
        {isBestSeller && (
          <span className="rounded-full border border-azraq-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-azraq-700">
            {lang === 'ar' ? 'الأكثر مبيعاً' : 'Best Seller'}
          </span>
        )}
        {isNew && !isBestSeller && (
          <span className="rounded-full bg-azraq-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
            {lang === 'ar' ? 'جديد' : 'New'}
          </span>
        )}
        {product.is_sample && (
          <span className="rounded-full border border-azraq-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-azraq-500">
            {lang === 'ar' ? 'قيد المراجعة' : 'Under review'}
          </span>
        )}
      </div>

      <Link to={`/product/${product.slug || product.id}`} className="relative block">
        <div className="aspect-square overflow-hidden bg-azraq-50">
          {img ? (
            <img
              src={img}
              alt={name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-azraq-300">
              <Truck size={36} />
            </div>
          )}
        </div>
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-azraq-950/60">
            <span className="rounded-lg border border-red-300 bg-white/95 px-3 py-1 text-xs font-bold text-red-600">
              {t('outOfStock', lang)}
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        {product.brand && (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-azraq-400">{product.brand}</p>
        )}
        <Link to={`/product/${product.slug || product.id}`}>
          <h3 className="mb-2 line-clamp-2 min-h-[2.6rem] text-sm font-bold leading-6 text-azraq-950 transition hover:text-orange-600">
            {name}
          </h3>
        </Link>

        {product.sku && (
          <p className="mb-2 text-[10px] text-azraq-400" dir="ltr">
            {t('sku', lang)}: {product.sku}
          </p>
        )}

        <div className="mt-auto">
          <div className="mb-1 flex flex-wrap items-baseline gap-2">
            {price != null && currency ? (
              <span className="text-xl font-black tracking-tight text-azraq-700">{formatPrice(price, currency)}</span>
            ) : (
              <span className="text-sm font-bold text-azraq-400">{t('priceOnRequest', lang)}</span>
            )}
            {hasDiscount && currency && (
              <span className="text-xs text-azraq-300 line-through">
                {formatPrice(product.compare_at_price! * currency.rate, currency)}
              </span>
            )}
          </div>
          {usd && product.price != null && currency?.code !== usd.code && (
            <p className="mb-3 text-[11px] text-azraq-400" dir="ltr">
              ≈ {formatPrice(product.price, usd)}
            </p>
          )}
        </div>

        <div className="mt-3 flex gap-2">
          <Link
            to={`/product/${product.slug || product.id}`}
            className="btn-dark flex-1 !px-2 !py-2 !text-[11px]"
          >
            <Eye size={13} />
            {lang === 'ar' ? 'التفاصيل' : 'Details'}
          </Link>
          <button
            onClick={handleAdd}
            disabled={price == null || !inStock}
            className="btn-gold flex-1 !px-2 !py-2 !text-[11px]"
          >
            <ShoppingBag size={13} />
            {t('addToCart', lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
