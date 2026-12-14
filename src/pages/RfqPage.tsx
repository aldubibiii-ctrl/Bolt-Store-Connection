import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Loader2, CheckCircle2, MessageCircle, Plus, Trash2 } from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { supabase } from '@/lib/supabase';
import { useSettings } from '@/contexts/SettingsContext';
import { useAuth } from '@/contexts/AuthContext';
import { whatsappLink, FALLBACK_SETTINGS } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';

interface RfqLine {
  product_id: string | null;
  name_ar: string;
  name_en: string;
  sku: string | null;
  quantity: number;
  target_price: number | null;
}

const EMPTY_LINE: RfqLine = { product_id: null, name_ar: '', name_en: '', sku: '', quantity: 1, target_price: null };

function makeReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref = 'RFQ-';
  for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
  return ref;
}

export default function RfqPage() {
  const settings = useSettings();
  const { merchantStatus } = useAuth();
  const { lang } = useApp();
  const [lines, setLines] = useState<RfqLine[]>([{ ...EMPTY_LINE }]);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneRef, setDoneRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setLine = (i: number, patch: Partial<RfqLine>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const submit = async () => {
    setError(null);
    if (!contactName.trim() || !contactPhone.trim()) {
      setError('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }
    const valid = lines.filter((l) => l.name_ar.trim() && l.quantity >= 1);
    if (valid.length === 0) {
      setError('أضف بنداً واحداً على الأقل مع اسم المنتج والكمية.');
      return;
    }
    setBusy(true);
    const reference = makeReference();
    const { data: quote, error: quoteError } = await supabase
      .from('rfq_quotes')
      .insert({
        reference,
        contact_name: contactName.trim(),
        contact_phone: contactPhone.trim(),
        city: city.trim() || null,
        notes: notes.trim() || null,
      })
      .select('id')
      .maybeSingle();

    if (quoteError || !quote) {
      setBusy(false);
      setError('تعذر إرسال الطلب — حاول مجدداً أو راسلنا عبر واتساب.');
      return;
    }

    const { error: itemsError } = await supabase.from('rfq_items').insert(
      valid.map((l) => ({
        rfq_id: quote.id,
        product_id: l.product_id,
        name_ar: l.name_ar.trim(),
        name_en: l.name_en.trim() || null,
        sku: l.sku?.trim() || null,
        quantity: Math.min(Math.max(1, Math.floor(l.quantity)), 100000),
        target_price: l.target_price != null && l.target_price > 0 ? l.target_price : null,
      }))
    );

    setBusy(false);
    if (itemsError) {
      setError('تم إنشاء الطلب لكن حدثت مشكلة في البنود — راسلنا عبر واتساب مع الرقم المرجعي.');
      setDoneRef(reference);
      return;
    }
    setDoneRef(reference);
  };

  const waMessage = () => {
    const lines2 = validLines().map((l) => `- ${l.name_ar} × ${l.quantity}`);
    return `طلب عرض سعر ${doneRef}:\n${lines2.join('\n')}\nالاسم: ${contactName}\nالهاتف: ${contactPhone}`;
  };

  const validLines = () => lines.filter((l) => l.name_ar.trim() && l.quantity >= 1);

  if (doneRef) {
    return (
      <div className="container-emp py-16">
        <PageTitle titleAr="تم إرسال طلب عرض السعر" titleEn="RFQ submitted" />
        <div className="mx-auto max-w-lg rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
          <h1 className="mt-4 text-xl font-extrabold text-azraq-950">تم استلام طلبك</h1>
          <p className="mt-2 text-sm text-azraq-600">
            الرقم المرجعي: <span className="font-extrabold text-orange-600" dir="ltr">{doneRef}</span>
          </p>
          <p className="mt-3 text-xs leading-6 text-azraq-600">
            سيراجع فريق المبيعات الطلب ويرد عليك بعرض سعر رسمي عبر واتساب أو الهاتف.
          </p>
          <a
            href={whatsappLink(settings.whatsapp || FALLBACK_SETTINGS.whatsapp, waMessage())}
            target="_blank"
            rel="noreferrer"
            className="btn-gold mt-5 inline-flex items-center gap-2"
          >
            <MessageCircle size={16} /> إرسال نسخة عبر واتساب
          </a>
          <div className="mt-3">
            <Link to="/products" className="btn-outline inline-flex">متابعة التصفح</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-emp py-10">
      <PageTitle titleAr="طلب عرض سعر (RFQ)" titleEn="Request for Quote" />
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-azraq-100 bg-azraq-50 p-4">
          <FileText size={22} className="text-azraq-600" />
          <p className="text-xs leading-6 font-semibold text-azraq-800">
            اطلب عرض سعر رسمي للكميات — أضف المنتجات والكميات المستهدفة
            {merchantStatus === 'approved' ? '. كتاجر معتمد ستُرض لك أسعارنا الخاصة تلقائياً بعد الرد.' : '. هذه الخدمة متاحة للتجار والزوار.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">{error}</div>
        )}

        <div className="space-y-4 rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-azraq-900">بنود الطلب</h3>
          {lines.map((line, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-azraq-100 p-3 sm:grid-cols-12">
              <input
                placeholder="اسم المنتج (عربي) *"
                value={line.name_ar}
                onChange={(e) => setLine(i, { name_ar: e.target.value })}
                className="input-emp sm:col-span-4"
              />
              <input
                placeholder="SKU / الكود"
                value={line.sku || ''}
                onChange={(e) => setLine(i, { sku: e.target.value })}
                className="input-emp sm:col-span-2"
                dir="ltr"
              />
              <input
                type="number"
                min={1}
                placeholder="الكمية"
                value={line.quantity}
                onChange={(e) => setLine(i, { quantity: parseInt(e.target.value) || 1 })}
                className="input-emp sm:col-span-2"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="سعر مستهدف (دولار)"
                value={line.target_price ?? ''}
                onChange={(e) => setLine(i, { target_price: e.target.value ? parseFloat(e.target.value) : null })}
                className="input-emp sm:col-span-3"
              />
              <button
                onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                disabled={lines.length === 1}
                className="flex items-center justify-center rounded-lg border border-red-200 text-red-500 transition hover:bg-red-50 disabled:opacity-30 sm:col-span-1"
                aria-label="حذف"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <button
            onClick={() => setLines((ls) => [...ls, { ...EMPTY_LINE }])}
            className="btn-outline !py-2 text-xs"
          >
            <Plus size={14} /> إضافة بند
          </button>

          <hr className="border-azraq-100" />

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-emp">الاسم *</label>
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="input-emp" />
            </div>
            <div>
              <label className="label-emp">الهاتف / واتساب *</label>
              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="input-emp" dir="ltr" placeholder="7xxxxxxxx" />
            </div>
            <div>
              <label className="label-emp">المدينة</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="input-emp" />
            </div>
          </div>
          <div>
            <label className="label-emp">ملاحظات</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input-emp min-h-20" placeholder={lang === 'ar' ? 'مواصفات، علامات مفضلة، موعد التسليم...' : 'Specs, preferred brands, delivery date...'} />
          </div>

          <button onClick={submit} disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            إرسال طلب عرض السعر
          </button>
        </div>
      </div>
    </div>
  );
}
