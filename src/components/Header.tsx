import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { useCart } from '@/contexts/CartContext';
import { useSettings } from '@/contexts/SettingsContext';
import { t } from '@/lib/i18n';
import { Search, ShoppingCart, Globe, ChevronDown, Menu, X, Phone, Crown, MoreVertical, Info, Package, LayoutDashboard, Store, ClipboardList, BookOpen } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';


export default function Header() {
  const { lang, setLang, currency, setCurrencyCode, currencies } = useApp();
  const { count } = useCart();
  const settings = useSettings();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [curOpen, setCurOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const curRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    const onClick = (e: MouseEvent) => {
      if (curRef.current && !curRef.current.contains(e.target as Node)) setCurOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    window.addEventListener('scroll', onScroll);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick);
    };
  }, []);

  const siteName = lang === 'ar' ? settings.site_name_ar : settings.site_name_en;

  const navItems = [
    { to: '/', label: t('home', lang) },
    { to: '/products', label: t('products', lang) },
    { to: '/catalog', label: lang === 'ar' ? 'الكتالوج' : 'Catalog' },
    { to: '/rfq', label: lang === 'ar' ? 'عرض سعر' : 'Get a Quote' },
    { to: '/about', label: t('about', lang) },
    { to: '/contact', label: t('contact', lang) },
  ];

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/products?q=${encodeURIComponent(query)}`);
    setMobileOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b border-azraq-100 bg-white/95 backdrop-blur transition-all duration-300 ${
        scrolled ? 'shadow-md shadow-azraq-900/5' : ''
      }`}
    >
      <div className="container-emp flex h-16 items-center gap-3 sm:h-20">
        <button
          className="rounded-lg p-2 text-azraq-700 hover:text-orange-500 lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Menu"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          {settings.logo_url ? (
            <img
              src={settings.logo_url || BRAND_LOGO_URL}
              alt={siteName}
              className="h-10 w-16 rounded-lg border border-azraq-100 bg-white object-contain p-1 sm:h-12 sm:w-20"
            />
          ) : (
            <Crown size={28} className="text-azraq-600" />
          )}
          <span className="hidden flex-col leading-tight sm:flex">
            <span className="text-base font-extrabold text-azraq-950">{siteName}</span>
            <span className="text-[10px] font-semibold tracking-wide text-orange-500">
              {lang === 'ar' ? settings.tagline_ar : settings.tagline_en}
            </span>
          </span>
        </Link>

        <form onSubmit={submitSearch} className="relative mx-auto hidden w-full max-w-md lg:block">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search', lang)}
            className="input-emp !ps-10"
          />
          <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-azraq-400" />
        </form>

        <div className="ms-auto flex items-center gap-1.5 sm:gap-3">
          <div ref={moreRef} className="relative">
            <button
              onClick={() => setMoreOpen(!moreOpen)}
              className="rounded-lg border border-azraq-200 p-2 text-azraq-700 transition hover:border-orange-400 hover:text-orange-500"
              aria-label={lang === 'ar' ? 'المزيد' : 'More'}
            >
              <MoreVertical size={16} />
            </button>
            {moreOpen && (
              <div className="card-dark absolute end-0 top-full z-50 mt-2 w-60 overflow-hidden !rounded-xl shadow-2xl">
                <Link to="/products" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <Package size={15} className="text-azraq-400" />
                  {t('products', lang)}
                </Link>
                <Link to="/catalog" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <BookOpen size={15} className="text-azraq-400" />
                  {lang === 'ar' ? 'كتالوج الجملة' : 'Wholesale Catalog'}
                </Link>
                <Link to="/rfq" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <ClipboardList size={15} className="text-azraq-400" />
                  {lang === 'ar' ? 'طلب عرض سعر' : 'Request a Quote'}
                </Link>
                <Link to="/cart" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <ShoppingCart size={15} className="text-azraq-400" />
                  {t('cart', lang)}
                </Link>
                <Link to="/about" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <Info size={15} className="text-azraq-400" />
                  {t('about', lang)}
                </Link>
                <Link to="/merchant" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600">
                  <Store size={15} className="text-azraq-400" />
                  {lang === 'ar' ? 'بوابة التجار' : 'Merchant Portal'}
                </Link>
                <div className="border-t border-azraq-100">
                  <Link to="/admin" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-orange-600 transition hover:bg-orange-50">
                    <LayoutDashboard size={15} className="text-orange-500" />
                    {lang === 'ar' ? 'لوحة الإدارة' : 'Admin Panel'}
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div ref={curRef} className="relative">
            <button
              onClick={() => setCurOpen(!curOpen)}
              className="flex items-center gap-1 rounded-lg border border-azraq-200 px-2.5 py-1.5 text-xs font-bold text-azraq-700 transition hover:border-orange-400 hover:text-orange-500"
            >
              {currency ? (lang === 'ar' ? currency.name_ar : currency.name_en) : '...'}
              <ChevronDown size={12} />
            </button>
            {curOpen && (
              <div className="card-dark absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden !rounded-xl shadow-2xl">
                {currencies.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => {
                      setCurrencyCode(c.code);
                      setCurOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-xs transition hover:bg-azraq-50 ${
                      currency?.code === c.code ? 'font-bold text-orange-600' : 'text-azraq-700'
                    }`}
                  >
                    <span>{lang === 'ar' ? c.name_ar : c.name_en}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-1 rounded-lg border border-azraq-200 px-2.5 py-1.5 text-xs font-bold text-azraq-700 transition hover:border-orange-400 hover:text-orange-500"
          >
            <Globe size={13} className="text-azraq-400" />
            {t('language', lang)}
          </button>

          <Link
            to="/cart"
            className="relative rounded-lg border border-azraq-200 p-2 text-azraq-700 transition hover:border-orange-400 hover:text-orange-500"
            aria-label={t('cart', lang)}
          >
            <ShoppingCart size={18} />
            {count > 0 && (
              <span className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-extrabold text-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>

      <nav className="hidden border-t border-azraq-50 bg-white lg:block">
        <div className="container-emp flex h-11 items-center gap-6">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-xs font-bold tracking-wide transition hover:text-orange-500 ${
                  isActive ? 'text-orange-600' : 'text-azraq-600'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <a
            href={`tel:${settings.phone}`}
            className="ms-auto flex items-center gap-1.5 text-xs font-bold text-azraq-600 transition hover:text-orange-500"
          >
            <Phone size={13} />
            <span dir="ltr">{settings.phone}</span>
          </a>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-azraq-100 bg-white lg:hidden">
          <div className="container-emp space-y-3 py-4">
            <form onSubmit={submitSearch} className="relative">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('search', lang)}
                className="input-emp !ps-10"
              />
              <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-azraq-400" />
            </form>
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-bold text-azraq-700 transition hover:bg-azraq-50 hover:text-orange-600"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
