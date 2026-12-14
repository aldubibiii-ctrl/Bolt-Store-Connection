import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, LogIn, UserPlus, Loader2, CheckCircle2, Clock, XCircle } from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { useAuth } from '@/contexts/AuthContext';

const ACTIVITY_TYPES = [
  { value: 'accessories', ar: 'زينة سيارات', en: 'Car Accessories' },
  { value: 'upholstery', ar: 'تنجيد سيارات', en: 'Car Upholstery' },
  { value: 'distributor', ar: 'موزع', en: 'Distributor' },
  { value: 'wholesaler', ar: 'تاجر جملة', en: 'Wholesaler' },
];

interface MerchantForm {
  shop_name: string;
  owner_name: string;
  phone: string;
  city: string;
  shop_address: string;
  activity_type: string;
  whatsapp: string;
  notes: string;
}

const EMPTY_FORM: MerchantForm = {
  shop_name: '',
  owner_name: '',
  phone: '',
  city: '',
  shop_address: '',
  activity_type: 'accessories',
  whatsapp: '',
  notes: '',
};

export default function MerchantAuthPage() {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [form, setForm] = useState<MerchantForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const setField = (key: keyof MerchantForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submitSignin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await signIn(email.trim(), password);
    setBusy(false);
    if (err) {
      setError('تحقق من البريد الإلكتروني وكلمة المرور وحاول مرة أخرى.');
      return;
    }
    navigate('/account');
  };

  const submitRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    if (!form.shop_name.trim() || !form.owner_name.trim() || !form.phone.trim() || !form.city.trim()) {
      setError('يرجى إكمال الحقول المطلوبة: اسم المحل، صاحب المحل، الهاتف، المدينة.');
      return;
    }
    setBusy(true);
    const { error: err } = await signUp(email.trim(), password);
    if (err) {
      setBusy(false);
      setError('تعذر إنشاء الحساب. قد يكون البريد مستخدماً مسبقاً — جرّب تسجيل الدخول.');
      return;
    }
    const { error: insertError } = await supabaseClientInsert(form);
    setBusy(false);
    if (insertError) {
      setError('تم إنشاء الحساب لكن تعذر إرسال طلب الانضمام. تواصل معنا عبر واتساب لإكمال الاعتماد.');
      setRegistered(true);
      return;
    }
    setRegistered(true);
  };

  if (registered) {
    return (
      <div className="container-emp py-16">
        <PageTitle titleAr="تم إرسال طلب الانضمام" titleEn="Application submitted" />
        <div className="mx-auto max-w-lg rounded-2xl border border-azraq-100 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 size={48} className="mx-auto text-orange-500" />
          <h1 className="mt-4 text-xl font-extrabold text-azraq-950">تم استلام طلب الانضمام</h1>
          <p className="mt-3 text-sm leading-7 text-azraq-700">
            شكراً لانضمامك إلى «الأزرق لزينة السيارات». سيراجع فريقنا بيانات محلك
            ويعتمد حسابك يدوياً — عادة خلال يوم عمل. عند الاعتماد ستظهر لك أسعار
            الجملة الخاصة بالتجار المعتمدين.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-orange-50 px-4 py-3 text-xs font-bold text-orange-700">
            <Clock size={15} />
            حالتك الحالية: بانتظار موافقة الإدارة
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/account" className="btn-gold justify-center">حسابي</Link>
            <Link to="/products" className="btn-outline justify-center">تصفح الكتالوج</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-emp py-10">
      <PageTitle
        titleAr={mode === 'signin' ? 'دخول التجار' : 'تسجيل تاجر جديد'}
        titleEn={mode === 'signin' ? 'Merchant sign in' : 'Merchant registration'}
      />
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-azraq-100 bg-azraq-50 p-4">
          <Store size={22} className="text-azraq-600" />
          <p className="text-xs leading-6 font-semibold text-azraq-800">
            بوابة التجار — سجّل بيانات محلك ليصلك كتالوج الجملة وأسعار التجار
            المعتمدين. الاعتماد يدوي من الإدارة ولا توجد أي رسوم اشتراك.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-azraq-50 p-1.5">
          <button
            onClick={() => { setMode('signin'); setError(null); }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-extrabold transition ${
              mode === 'signin' ? 'bg-white text-azraq-900 shadow' : 'text-azraq-500'
            }`}
          >
            <LogIn size={16} /> دخول
          </button>
          <button
            onClick={() => { setMode('register'); setError(null); }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-extrabold transition ${
              mode === 'register' ? 'bg-white text-azraq-900 shadow' : 'text-azraq-500'
            }`}
          >
            <UserPlus size={16} /> تسجيل تاجر جديد
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
            <XCircle size={15} /> {error}
          </div>
        )}

        {mode === 'signin' ? (
          <form onSubmit={submitSignin} className="space-y-4 rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm">
            <div>
              <label className="label-emp">البريد الإلكتروني</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-emp" dir="ltr" />
            </div>
            <div>
              <label className="label-emp">كلمة المرور</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-emp" dir="ltr" />
            </div>
            <button disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              دخول
            </button>
          </form>
        ) : (
          <form onSubmit={submitRegister} className="space-y-4 rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-emp">اسم المحل *</label>
                <input required value={form.shop_name} onChange={(e) => setField('shop_name', e.target.value)} className="input-emp" />
              </div>
              <div>
                <label className="label-emp">صاحب المحل *</label>
                <input required value={form.owner_name} onChange={(e) => setField('owner_name', e.target.value)} className="input-emp" />
              </div>
              <div>
                <label className="label-emp">الهاتف *</label>
                <input required value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="input-emp" dir="ltr" placeholder="7xxxxxxxx" />
              </div>
              <div>
                <label className="label-emp">المدينة / المحافظة *</label>
                <input required value={form.city} onChange={(e) => setField('city', e.target.value)} className="input-emp" />
              </div>
            </div>
            <div>
              <label className="label-emp">عنوان المحل</label>
              <input value={form.shop_address} onChange={(e) => setField('shop_address', e.target.value)} className="input-emp" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-emp">نوع النشاط *</label>
                <select value={form.activity_type} onChange={(e) => setField('activity_type', e.target.value)} className="input-emp">
                  {ACTIVITY_TYPES.map((a) => (
                    <option key={a.value} value={a.value}>{a.ar}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-emp">واتساب</label>
                <input value={form.whatsapp} onChange={(e) => setField('whatsapp', e.target.value)} className="input-emp" dir="ltr" placeholder="7xxxxxxxx" />
              </div>
            </div>
            <div>
              <label className="label-emp">ملاحظات</label>
              <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} className="input-emp min-h-20" />
            </div>
            <div>
              <label className="label-emp">البريد الإلكتروني *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-emp" dir="ltr" />
            </div>
            <div>
              <label className="label-emp">كلمة المرور *</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-emp" dir="ltr" />
            </div>
            <button disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
              إرسال طلب الانضمام
            </button>
            <p className="text-center text-[11px] leading-5 text-azraq-500">
              بالتسجيل أنت توافق على مراجعة الإدارة لبيانات محلك قبل تفعيل أسعار الجملة.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

async function supabaseClientInsert(form: MerchantForm) {
  const { supabase } = await import('@/lib/supabase');
  return supabase.from('merchant_applications').insert({
    shop_name: form.shop_name.trim(),
    owner_name: form.owner_name.trim(),
    phone: form.phone.trim(),
    city: form.city.trim(),
    shop_address: form.shop_address.trim() || null,
    activity_type: form.activity_type,
    whatsapp: form.whatsapp.trim() || null,
    notes: form.notes.trim() || null,
  });
}