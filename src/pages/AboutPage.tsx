import { Link } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import { t } from '@/lib/i18n';
import { whatsappLink } from '@/lib/utils';
import PageTitle from '@/components/PageTitle';
import { Phone, MapPin, MessageCircle } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';

export default function AboutPage() {
  const { lang } = useApp();
  const settings = useSettings();
  const phones = settings.phones.length > 0 ? settings.phones : [settings.phone];
  const about = lang === 'ar' ? settings.about_ar : settings.about_en;
  const address = lang === 'ar' ? settings.address_ar : settings.address_en;

  return (
    <div className="container-emp py-12">
      <PageTitle titleKey={lang === 'ar' ? 'من نحن' : 'About'} fallback="About | AL'AZRAQ CAR ACCESSORIES" />
      <div className="card-dark mx-auto max-w-4xl p-8 text-center sm:p-12">
        <img src={settings.logo_url || BRAND_LOGO_URL} alt={settings.site_name_en} className="mx-auto mb-6 h-24 w-40 rounded-xl border border-azraq-200 bg-white object-contain p-2" />
        <h1 className="section-title mb-4">{t('aboutEmbrator', lang)}</h1>
        <p className="gold-text mb-6 text-lg font-bold">{lang === 'ar' ? settings.tagline_ar : settings.tagline_en}</p>
        <p className="whitespace-pre-line text-sm leading-8 text-silver-700">{about}</p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {phones.map((number) => (
            <a key={number} href={`tel:${number}`} className="card-dark flex flex-col items-center gap-2 p-5 transition hover:border-orange-400/60">
              <Phone size={20} className="text-orange-500" />
              <span className="text-xs font-bold text-navy-950" dir="ltr">{number}</span>
              <span className="text-[10px] text-silver-500">{t('callUs', lang)}</span>
            </a>
          ))}
          <a
            href={whatsappLink(settings.whatsapp, lang === 'ar' ? 'مرحباً، أود الاستفسار عن منتجات الجملة' : 'Hello, I would like to ask about wholesale products')}
            target="_blank"
            rel="noreferrer"
            className="card-dark flex flex-col items-center gap-2 p-5 transition hover:border-orange-400/60"
          >
            <MessageCircle size={20} className="text-orange-500" />
            <span className="text-xs font-bold text-navy-950">{t('whatsapp', lang)}</span>
          </a>
          <div className="card-dark flex flex-col items-center gap-2 p-5">
            <MapPin size={20} className="text-orange-500" />
            <span className="text-xs font-bold text-navy-950">{address}</span>
            <span className="text-[10px] text-silver-500">{t('location', lang)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { lang } = useApp();
  const settings = useSettings();
  const phones = settings.phones.length > 0 ? settings.phones : [settings.phone];
  const waMsg = lang === 'ar' ? 'مرحباً، أود التواصل معكم' : 'Hello, I would like to get in touch';

  return (
    <div className="container-emp py-12">
      <PageTitle titleKey={lang === 'ar' ? 'اتصل بنا' : 'Contact'} fallback="Contact | AL'AZRAQ CAR ACCESSORIES" />
      <div className="card-dark mx-auto max-w-4xl p-8 text-center sm:p-12">
        <h1 className="section-title mb-4">{t('contactUs', lang)}</h1>
        <p className="gold-text mb-8 text-lg font-bold">{lang === 'ar' ? settings.tagline_ar : settings.tagline_en}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {phones.map((number) => (
            <a key={number} href={`tel:${number}`} className="card-dark flex flex-col items-center gap-2 p-5 transition hover:border-orange-400/60">
              <Phone size={20} className="text-orange-500" />
              <span className="text-xs font-bold text-navy-950" dir="ltr">{number}</span>
              <span className="text-[10px] text-silver-500">{t('callUs', lang)}</span>
            </a>
          ))}
          <a href={whatsappLink(settings.whatsapp, waMsg)} target="_blank" rel="noreferrer" className="card-dark flex flex-col items-center gap-2 p-5 transition hover:border-orange-400/60">
            <MessageCircle size={20} className="text-orange-500" />
            <span className="text-xs font-bold text-navy-950">{t('whatsapp', lang)}</span>
            <span className="text-[10px] text-silver-500">{t('whatsapp', lang)}</span>
          </a>
          <div className="card-dark flex flex-col items-center gap-2 p-5">
            <MapPin size={20} className="text-orange-500" />
            <span className="text-xs font-bold text-navy-950">{lang === 'ar' ? settings.address_ar : settings.address_en}</span>
            <span className="text-[10px] text-silver-500">{t('location', lang)}</span>
          </div>
        </div>
        <Link to="/products" className="btn-gold mt-8">{t('shopNow', lang)}</Link>
      </div>
    </div>
  );
}
