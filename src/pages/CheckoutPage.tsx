import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { useCart } from '@/contexts/CartContext';
import { useSettings } from '@/contexts/SettingsContext';
import { t } from '@/lib/i18n';
import { buildOrderMessage, formatPrice, whatsappLink } from '@/lib/utils';
import { CheckCircle2, Loader2, Banknote, Landmark, Store, Truck, ArrowRight, ArrowLeft } from 'lucide-react';

export default function CheckoutPage() {
  const { lang, currency, currencies } = useApp();
  const { items, total, clear } = useCart();
  const settings = useSettings();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'shipment'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank'>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ orderNumber: string; waLink: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !phone.trim()) {
      setError(lang === 'ar' ? 'يرجى إدخال الاسم ورقم الهاتف' : 'Please enter your name and phone number');
      return;
    }
    if (!currency) return;
    setSubmitting(true);
    try {
      const orderNumber = `EMP-${Date.now().toString(36).toUpperCase()}`;
      const deliveryLabel =
        deliveryMethod === 'pickup' ? t('pickup', lang) : t('shipment', lang);
      const paymentLabel =
        paymentMethod === 'cash' ? t('cashOnDelivery', lang) : t('bankTransfer', lang);

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumber,
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          address: address.trim() || null,
          currency_code: currency.code,
          exchange_rate: currency.rate,
          delivery_method: deliveryMethod,
          payment_method: paymentMethod,
          notes: notes.trim() || null,
          subtotal: total,
          total,
        })
        .select('id')
        .single();
      if (orderError) throw orderError;

      const { error: itemsError } = await supabase.from('order_items').insert(
        items.map((i) => ({
          order_id: order.id,
          product_id: i.productId,
          name_ar: i.name_ar,
          name_en: i.name_en,
          unit_price: i.price,
          quantity: i.qty,
          sku: i.sku,
        }))
      );
      if (itemsError) throw itemsError;

      const msg = buildOrderMessage(
        orderNumber,
        name.trim(),
        phone.trim(),
        address.trim(),
        deliveryLabel,
        paymentLabel,
        items.map((i) => ({ name: lang === 'ar' ? i.name_ar : i.name_en, qty: i.qty, price: i.price })),
        total,
        lang === 'ar' ? currency.name_ar : currency.name_en,
        lang
      );
      clear();
      setDone({ orderNumber, waLink: whatsappLink(settings.whatsapp, msg) });
    } catch (err) {
      setError(lang === 'ar' ? 'حدث خطأ أثناء تسجيل الطلب، حاول مرة أخرى' : 'Something went wrong placing the order, please try again');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="container-emp py-20 text-center">
        <CheckCircle2 size={64} className="mx-auto mb-6 text-gold-400" />
        <h1 className="mb-2 text-2xl font-extrabold text-white">{t('orderSuccess', lang)}</h1>
        <p className="mb-2 text-sm text-silver-400">{t('orderSuccessHint', lang)}</p>
        <p className="mb-8 text-sm font-bold text-gold-400">
          {t('orderNumber', lang)}: {done.orderNumber}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <a href={done.waLink} target="_blank" rel="noreferrer" className="btn-gold">
            {t('whatsapp', lang)}
          </a>
          <button onClick={() => navigate('/products')} className="btn-outline">{t('continueShopping', lang)}</button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-emp py-24 text-center">
        <p className="mb-8 text-sm text-silver-400">{t('emptyCart', lang)}</p>
        <Link to="/products" className="btn-gold">{t('continueShopping', lang)}</Link>
      </div>
    );
  }

  return (
    <div className="container-emp py-10">
      <h1 className="section-title mb-8">{t('checkout', lang)}</h1>
      <button
        onClick={() => navigate('/cart')}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900/60 px-3.5 py-2 text-xs font-bold text-silver-300 transition hover:border-gold-500/50 hover:text-gold-400"
      >
        {lang === 'ar' ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
        {lang === 'ar' ? 'الرجوع إلى السلة' : 'Back to cart'}
      </button>
      <form onSubmit={submit} className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card-dark p-6">
            <h2 className="mb-4 text-sm font-extrabold text-gold-400">{t('customerInfo', lang)}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-emp">{t('fullName', lang)} *</label>
                <input className="input-emp" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="label-emp">{t('phone', lang)} *</label>
                <input className="input-emp" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </div>
              <div className="sm:col-span-2">
                <label className="label-emp">{t('address', lang)}</label>
                <input className="input-emp" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label-emp">{t('notes', lang)}</label>
                <textarea className="input-emp min-h-[80px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="card-dark p-6">
            <h2 className="mb-4 text-sm font-extrabold text-gold-400">{t('deliveryMethod', lang)}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {settings.delivery_pickup && (
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('pickup')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-start transition ${
                    deliveryMethod === 'pickup' ? 'border-gold-500 bg-gold-500/10' : 'border-navy-600 hover:border-gold-500/40'
                  }`}
                >
                  <Store size={20} className="text-gold-400" />
                  <span className="text-xs font-bold text-white">{t('pickup', lang)}</span>
                </button>
              )}
              {settings.delivery_shipment && (
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('shipment')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-start transition ${
                    deliveryMethod === 'shipment' ? 'border-gold-500 bg-gold-500/10' : 'border-navy-600 hover:border-gold-500/40'
                  }`}
                >
                  <Truck size={20} className="text-gold-400" />
                  <span className="text-xs font-bold text-white">{t('shipment', lang)}</span>
                </button>
              )}
            </div>
          </div>

          <div className="card-dark p-6">
            <h2 className="mb-4 text-sm font-extrabold text-gold-400">{t('paymentMethod', lang)}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {settings.payment_cash_on_delivery && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-start transition ${
                    paymentMethod === 'cash' ? 'border-gold-500 bg-gold-500/10' : 'border-navy-600 hover:border-gold-500/40'
                  }`}
                >
                  <Banknote size={20} className="text-gold-400" />
                  <span className="text-xs font-bold text-white">{t('cashOnDelivery', lang)}</span>
                </button>
              )}
              {settings.payment_bank_transfer && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-start transition ${
                    paymentMethod === 'bank' ? 'border-gold-500 bg-gold-500/10' : 'border-navy-600 hover:border-gold-500/40'
                  }`}
                >
                  <Landmark size={20} className="text-gold-400" />
                  <span className="text-xs font-bold text-white">{t('bankTransfer', lang)}</span>
                </button>
              )}
            </div>
            {paymentMethod === 'bank' && settings.payment_bank_details && (
              <p className="mt-4 rounded-lg border border-navy-600 bg-navy-900 p-4 text-xs leading-6 text-silver-300">
                {settings.payment_bank_details}
              </p>
            )}
          </div>
        </div>

        <div className="card-dark h-fit p-6">
          <h2 className="mb-4 text-sm font-extrabold text-gold-400">{t('orderNumber', lang) === 'Order Number' ? 'Order Summary' : 'ملخص الطلب'}</h2>
          <div className="mb-4 space-y-2.5 border-b border-navy-700 pb-4">
            {items.map((i) => (
              <div key={i.productId} className="flex justify-between gap-2 text-xs">
                <span className="text-silver-300">{lang === 'ar' ? i.name_ar : i.name_en} × {i.qty}</span>
                <span className="shrink-0 font-bold text-silver-100">
                  {currency ? formatPrice(i.price * i.qty, currency) : ''}
                </span>
              </div>
            ))}
          </div>
          <div className="mb-6 flex items-center justify-between">
            <span className="text-sm text-silver-300">{t('total', lang)}</span>
            <span className="text-xl font-black text-gold-400">
              {currency ? formatPrice(total, currency) : ''}
            </span>
          </div>
          {error && <p className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-300">{error}</p>}
          <button type="submit" disabled={submitting} className="btn-gold w-full">
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {t('placeOrder', lang)}
          </button>
        </div>
      </form>
    </div>
  );
}
