import { Link } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { useCart } from '@/contexts/CartContext';
import { t } from '@/lib/i18n';
import { formatPrice } from '@/lib/utils';
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';

export default function CartPage() {
  const { lang, currency } = useApp();
  const { items, remove, setQty, total } = useCart();

  if (items.length === 0) {
    return (
      <div className="container-emp py-24 text-center">
        <ShoppingBag size={56} className="mx-auto mb-6 text-navy-500" />
        <h1 className="mb-2 text-xl font-extrabold text-white">{t('emptyCart', lang)}</h1>
        <p className="mb-8 text-sm text-silver-400">{t('emptyCartHint', lang)}</p>
        <Link to="/products" className="btn-gold">{t('continueShopping', lang)}</Link>
      </div>
    );
  }

  return (
    <div className="container-emp py-10">
      <h1 className="section-title mb-8">{t('cart', lang)}</h1>
      <button
        onClick={() => (window.history.length > 1 ? window.history.back() : undefined)}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900/60 px-3.5 py-2 text-xs font-bold text-silver-300 transition hover:border-gold-500/50 hover:text-gold-400"
      >
        {lang === 'ar' ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
        {lang === 'ar' ? 'رجوع' : 'Back'}
      </button>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {items.map((item) => (
            <div key={item.productId} className="card-dark flex items-center gap-4 p-4">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-navy-800">
                {item.image && <img src={item.image} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-white">
                  {lang === 'ar' ? item.name_ar : item.name_en}
                </h3>
                <p className="mt-1 text-sm font-extrabold text-gold-400">
                  {currency ? formatPrice(item.price, currency) : ''}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex items-center rounded-lg border border-navy-600">
                    <button onClick={() => setQty(item.productId, item.qty - 1)} className="p-1.5 text-silver-300 hover:text-gold-400" aria-label="minus">
                      <Minus size={12} />
                    </button>
                    <span className="w-8 text-center text-xs font-bold text-white">{item.qty}</span>
                    <button onClick={() => setQty(item.productId, item.qty + 1)} className="p-1.5 text-silver-300 hover:text-gold-400" aria-label="plus">
                      <Plus size={12} />
                    </button>
                  </div>
                  <button
                    onClick={() => remove(item.productId)}
                    className="flex items-center gap-1 text-[11px] font-bold text-silver-500 transition hover:text-red-400"
                  >
                    <Trash2 size={13} />
                    {t('remove', lang)}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="card-dark h-fit p-6">
          <div className="mb-4 flex items-center justify-between text-sm">
            <span className="text-silver-300">{t('subtotal', lang)}</span>
            <span className="text-lg font-black text-gold-400">
              {currency ? formatPrice(total, currency) : ''}
            </span>
          </div>
          <Link to="/checkout" className="btn-gold w-full">{t('checkout', lang)}</Link>
          <Link to="/products" className="btn-outline mt-3 w-full">{t('continueShopping', lang)}</Link>
        </div>
      </div>
    </div>
  );
}
