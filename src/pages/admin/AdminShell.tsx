import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';
import { Loader2, Crown, LogOut, LayoutDashboard, Package, FolderTree, ShoppingCart, Settings, Coins, Star, ArrowLeft, Image, FileDown, Sparkles, Store, FileText, Link2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND_LOGO_URL } from '@/lib/brand';

async function isAdmin(): Promise<boolean> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return false;
  const { data } = await supabase.rpc('is_admin');
  return data === true;
}

export function useAdmin() {
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(false);
  const [noAdminYet, setNoAdminYet] = useState(false);

  const check = async () => {
    const result = await isAdmin();
    setAdmin(result);
    if (!result) {
        const { data: anyAdmin } = await supabase.rpc('has_any_admin');
      setNoAdminYet(anyAdmin === false);
    }
    setLoading(false);
  };

  useEffect(() => {
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void (async () => {
        await check();
      })();
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { loading, admin, noAdminYet, refresh: check };
}

const navItems = [
  { icon: LayoutDashboard, key: 'dashboard' },
  { icon: Package, key: 'products' },
  { icon: FolderTree, key: 'categories' },
  { icon: ShoppingCart, key: 'orders' },
  { icon: Coins, key: 'currencies' },
  { icon: Image, key: 'sliders' },
  { icon: FileDown, key: 'import' },
  { icon: Sparkles, key: 'studio' },
  { icon: Store, key: 'merchants' },
  { icon: FileText, key: 'rfq' },
  { icon: Link2, key: 'catalogShares' },
  { icon: Star, key: 'testimonials' },
  { icon: Settings, key: 'settings' },
] as const;

const adminLabels: Record<string, { ar: string; en: string }> = {
  dashboard: { ar: 'الرئيسية', en: 'Dashboard' },
  products: { ar: 'المنتجات', en: 'Products' },
  categories: { ar: 'الأقسام', en: 'Categories' },
  orders: { ar: 'الطلبات', en: 'Orders' },
  currencies: { ar: 'العملات وأسعار الصرف', en: 'Currencies & Rates' },
  testimonials: { ar: 'آراء العملاء', en: 'Testimonials' },
  sliders: { ar: 'السلايدات الرئيسية', en: 'Hero Sliders' },
  import: { ar: 'مدير الاستيراد', en: 'Import Manager' },
  studio: { ar: 'استوديو الصور الذكي', en: 'AI Product Studio' },
  merchants: { ar: 'اعتماد التجار', en: 'Merchant Approvals' },
  rfq: { ar: 'طلبات عروض الأسعار', en: 'RFQ Quotes' },
  catalogShares: { ar: 'روابط الكتالوج المشترك', en: 'Shared Catalog Links' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
};

export function AdminShell({
  active,
  lang,
  onNav,
  children,
}: {
  active: string;
  lang: 'ar' | 'en';
  onNav: (key: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-e border-navy-800 bg-navy-950 p-4 lg:flex">
        <div className="mb-8 flex items-center gap-2 px-2 pt-2">
          <img src={BRAND_LOGO_URL} alt="AL'AZRAQ CAR ACCESSORIES" className="h-9 w-12 rounded-lg border border-gold-500/50 bg-navy-950 object-contain p-1" />
          <span className="text-sm font-extrabold text-white">AL'AZRAQ</span>
        </div>
        <nav className="space-y-1">
          {navItems.map(({ icon: Icon, key }) => (
            <button
              key={key}
              onClick={() => onNav(key)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-bold transition ${
                active === key ? 'bg-gold-500/10 text-gold-400' : 'text-silver-300 hover:bg-navy-900 hover:text-white'
              }`}
            >
              <Icon size={16} />
              {adminLabels[key][lang]}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-2 pt-4">
          <Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold text-silver-400 hover:text-gold-300">
            <ArrowLeft size={14} className="rotate-180 rtl:rotate-0" />
            {t('home', lang)}
          </Link>
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold text-silver-400 transition hover:text-red-400"
          >
            <LogOut size={14} />
            {lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </div>
      </aside>

      <div className="flex-1 overflow-y-auto">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-navy-800 bg-navy-950/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <img src={BRAND_LOGO_URL} alt="AL'AZRAQ CAR ACCESSORIES" className="h-8 w-11 rounded-lg border border-gold-500/50 bg-navy-950 object-contain p-0.5" />
            <span className="text-xs font-extrabold text-white">AL'AZRAQ</span>
          </div>
          <button onClick={() => supabase.auth.signOut()} className="text-silver-400 hover:text-red-400">
            <LogOut size={18} />
          </button>
        </header>
        <div className="flex overflow-x-auto border-b border-navy-800 bg-navy-950 px-3 py-2 gap-1 lg:hidden">
          {navItems.map(({ icon: Icon, key }) => (
            <button
              key={key}
              onClick={() => onNav(key)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${
                active === key ? 'bg-gold-500 text-navy-950' : 'text-silver-300'
              }`}
            >
              <Icon size={13} />
              {adminLabels[key][lang]}
            </button>
          ))}
        </div>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

export function AdminLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 size={32} className="animate-spin text-gold-400" />
    </div>
  );
}
