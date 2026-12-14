import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { AdminShell, AdminLoader, useAdmin } from './AdminShell';
import AdminDashboard from './AdminDashboard';
import AdminProducts from './AdminProducts';
import AdminCategories from './AdminCategories';
import AdminOrders from './AdminOrders';
import AdminCurrencies from './AdminCurrencies';
import AdminTestimonials from './AdminTestimonials';
import AdminSettings from './AdminSettings';
import AdminSliders from './AdminSliders';
import AdminImport from './AdminImport';
import AdminStudio from './AdminStudio';
import AdminMerchants from './AdminMerchants';
import AdminRfq from './AdminRfq';
import AdminCatalogShares from './AdminCatalogShares';
import { Loader2, ShieldCheck } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';

export default function AdminPage() {
  const { lang } = useApp();
  const { loading, admin, noAdminYet } = useAdmin();
  const [active, setActive] = useState('dashboard');

  const [setupEmail, setSetupEmail] = useState('raowfrafeeq@gmail.com');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [setupDone, setSetupDone] = useState(false);

  const [email, setEmail] = useState('raowfrafeeq@gmail.com');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    setSetupBusy(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ email: setupEmail.trim(), password: setupPassword }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Setup failed');
      setSetupDone(true);
      setEmail(setupEmail.trim());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Setup failed';
      if (message.toLowerCase().includes('already exists')) setSetupDone(true);
      else setSetupError(message);
    } finally {
      setSetupBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setLoginError(lang === 'ar' ? 'بيانات الدخول غير صحيحة' : 'Invalid login credentials');
    setBusy(false);
  };

  if (loading) return <AdminLoader />;

  if (!admin) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="card-dark w-full max-w-md p-8">
          <img src={BRAND_LOGO_URL} alt="AL'AZRAQ CAR ACCESSORIES" className="mx-auto mb-4 h-16 w-24 rounded-xl border border-gold-500/50 bg-navy-950 object-contain p-1.5" />
          <h1 className="mb-1 text-center text-lg font-extrabold text-white">AL'AZRAQ</h1>
          <p className="mb-6 text-center text-xs text-silver-400">
            {lang === 'ar' ? 'دخول الإدارة' : 'Admin Login'}
          </p>

          {noAdminYet && !setupDone ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <p className="rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-xs leading-6 text-gold-300">
                {lang === 'ar'
                  ? 'لا يوجد حساب مالك بعد. أنشئ أول حساب إداري — لن تظهر هذه الشاشة مرة أخرى.'
                  : 'No owner account exists yet. Create the first admin account — this screen will not appear again.'}
              </p>
              <div>
                <label className="label-emp">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
                <input type="email" dir="ltr" className="input-emp" value={setupEmail} onChange={(e) => setSetupEmail(e.target.value)} required />
              </div>
              <div>
                <label className="label-emp">{lang === 'ar' ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}</label>
                <input type="password" dir="ltr" className="input-emp" value={setupPassword} onChange={(e) => setSetupPassword(e.target.value)} minLength={8} required />
              </div>
              {setupError && <p className="text-xs font-bold text-red-400">{setupError}</p>}
              <button type="submit" disabled={setupBusy} className="btn-gold w-full">
                {setupBusy && <Loader2 size={16} className="animate-spin" />}
                {lang === 'ar' ? 'إنشاء حساب المالك' : 'Create Owner Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {setupDone && (
                <p className="flex items-center gap-2 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-xs font-bold text-gold-300">
                  <ShieldCheck size={14} />
                  {lang === 'ar' ? 'تم إنشاء الحساب، سجّل الدخول الآن' : 'Account created, sign in now'}
                </p>
              )}
              <div>
                <label className="label-emp">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
                <input type="email" dir="ltr" className="input-emp" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <label className="label-emp">{lang === 'ar' ? 'كلمة المرور' : 'Password'}</label>
                <input type="password" dir="ltr" className="input-emp" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              {loginError && <p className="text-xs font-bold text-red-400">{loginError}</p>}
              <button type="submit" disabled={busy} className="btn-gold w-full">
                {busy && <Loader2 size={16} className="animate-spin" />}
                {lang === 'ar' ? 'دخول' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <AdminShell active={active} lang={lang} onNav={setActive}>
      {active === 'dashboard' && <AdminDashboard />}
      {active === 'products' && <AdminProducts />}
      {active === 'categories' && <AdminCategories />}
      {active === 'orders' && <AdminOrders />}
      {active === 'currencies' && <AdminCurrencies />}
      {active === 'sliders' && <AdminSliders />}
      {active === 'import' && <AdminImport />}
      {active === 'studio' && <AdminStudio />}
      {active === 'testimonials' && <AdminTestimonials />}
      {active === 'merchants' && <AdminMerchants />}
      {active === 'rfq' && <AdminRfq />}
      {active === 'catalogShares' && <AdminCatalogShares />}
      {active === 'settings' && <AdminSettings />}
    </AdminShell>
  );
}
