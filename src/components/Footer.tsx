import { Link } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import { t } from '@/lib/i18n';
import { Crown, Phone, MapPin, MessageCircle, BookOpen, ClipboardList } from 'lucide-react';
import { whatsappLink } from '@/lib/utils';
import { BRAND_LOGO_URL } from '@/lib/brand';

export default function Footer() {
  const { lang } = useApp();
  const settings = useSettings();
  const waMsg = lang === 'ar' ? 'مرحباً، أود الاستفسار' : 'Hello, I have an inquiry';

  return (
    <footer className="bg-azraq-950 text-azraq-200">
      <div className="container-emp grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="mb-4 flex items-center gap-2.5">
            {settings.logo_url ? (
              <img
                src={settings.logo_url || BRAND_LOGO_URL}
                alt={lang === 'ar' ? settings.site_name_ar : settings.site_name_en}
                className="h-10 w-16 rounded-lg border border-azraq-800 bg-white object-contain p-1"
              />
            ) : (
              <Crown size={24} className="text-orange-400" />
            )}
            <span className="text-base font-extrabold text-white">
              {lang === 'ar' ? settings.site_name_ar : settings.site_name_en}
            </span>
          </div>
          <p className="text-xs leading-6 text-azraq-300">
            {lang === 'ar' ? settings.tagline_ar : settings.tagline_en}
          </p>
          <p className="mt-3 rounded-lg border border-azraq-800 bg-azraq-900/60 px-3 py-2 text-[11px] font-bold text-orange-400">
            {lang === 'ar' ? 'مورد جملة لمحلات زينة السيارات' : 'Wholesale supplier for car accessory shops'}
          </p>
        </div>

        <div>
          <h4 className="mb-4 text-sm font-extrabold text-orange-400">{t('quickLinks', lang)}</h4>
          <ul className="space-y-2.5 text-xs text-azraq-300">
            <li><Link to="/" className="transition hover:text-orange-400">{t('home', lang)}</Link></li>
            <li><Link to="/products" className="transition hover:text-orange-400">{t('products', lang)}</Link></li>
            <li>
              <Link to="/catalog" className="inline-flex items-center gap-1.5 transition hover:text-orange-400">
                <BookOpen size={12} /> {lang === 'ar' ? 'كتالوج الجملة' : 'Wholesale Catalog'}
              </Link>
            </li>
            <li>
              <Link to="/rfq" className="inline-flex items-center gap-1.5 transition hover:text-orange-400">
                <ClipboardList size={12} /> {lang === 'ar' ? 'طلب عرض سعر' : 'Request a Quote'}
              </Link>
            </li>
            <li><Link to="/about" className="transition hover:text-orange-400">{t('about', lang)}</Link></li>
            <li><Link to="/contact" className="transition hover:text-orange-400">{t('contact', lang)}</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-sm font-extrabold text-orange-400">{t('contactUs', lang)}</h4>
          <ul className="space-y-2.5 text-xs text-azraq-300">
            <li className="flex items-center gap-2">
              <Phone size={13} className="text-orange-400" />
              <a href={`tel:${settings.phone}`} dir="ltr" className="transition hover:text-orange-400">{settings.phone}</a>
            </li>
            <li className="flex items-center gap-2">
              <MessageCircle size={13} className="text-orange-400" />
              <a href={whatsappLink(settings.whatsapp, waMsg)} target="_blank" rel="noreferrer" className="transition hover:text-orange-400">
                {t('whatsapp', lang)}
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MapPin size={13} className="mt-0.5 text-orange-400" />
              {lang === 'ar' ? settings.address_ar : settings.address_en}
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-sm font-extrabold text-orange-400">
            {lang === 'ar' ? 'للتجار والمحلات' : 'For Merchants'}
          </h4>
          <div className="space-y-2.5 text-xs">
            <Link to="/merchant" className="btn-gold !w-full !py-2 !text-xs">
              {lang === 'ar' ? 'سجّل محلك كتاجر' : 'Register as merchant'}
            </Link>
            <Link to="/account" className="btn-outline !w-full !py-2 !text-xs !border-azraq-700 !text-azraq-300 hover:!text-orange-400">
              {lang === 'ar' ? 'حسابي' : 'My Account'}
            </Link>
            <Link to="/admin" className="block rounded-lg px-4 py-2 text-center text-[11px] font-bold text-azraq-400 transition hover:text-orange-400">
              {t('adminLogin', lang)}
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-azraq-800/70">
        <div className="container-emp flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-4 text-[11px] font-bold text-azraq-400">
          <Link to="/policy/sales" className="transition hover:text-orange-400">{lang === 'ar' ? 'سياسة البيع والاستبدال' : 'Sales & Returns'}</Link>
          <span className="text-azraq-700">•</span>
          <Link to="/policy/terms" className="transition hover:text-orange-400">{lang === 'ar' ? 'شروط التعامل' : 'Terms of Business'}</Link>
          <span className="text-azraq-700">•</span>
          <Link to="/policy/privacy" className="transition hover:text-orange-400">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</Link>
        </div>
      </div>
      <div className="border-t border-azraq-800/70 py-4 text-center text-[11px] text-azraq-500">
        © {new Date().getFullYear()} {lang === 'ar' ? settings.site_name_ar : settings.site_name_en} — {t('rightsReserved', lang)}
      </div>
    </footer>
  );
}
