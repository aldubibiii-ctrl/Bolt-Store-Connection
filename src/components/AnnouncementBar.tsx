import { useApp } from '@/contexts/AppContext';

const MESSAGES = [
  { ar: 'تجهيزات الجملة لمحلات الزينة والموزعين', en: 'Wholesale supply for accessory shops and distributors' },
  { ar: 'اطلب عرض سعر للكميات بسهولة', en: 'Request a quote for bulk quantities' },
  { ar: 'تشكيلة واسعة من الزينة والتنجيد والحماية', en: 'A wide range of styling, upholstery and protection products' },
  { ar: 'تواصل مع فريق المبيعات عبر واتساب', en: 'Talk to our sales team on WhatsApp' },
];

export default function AnnouncementBar() {
  const { lang } = useApp();
  const items = [...MESSAGES, ...MESSAGES, ...MESSAGES];

  return (
    <div className="overflow-hidden bg-gradient-to-r from-orange-600 via-orange-500 to-orange-600 py-1.5">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap px-4">
        {items.map((m, i) => (
          <span key={i} className="text-[11px] font-extrabold text-white sm:text-xs">
            {lang === 'ar' ? m.ar : m.en}
            <span className="mx-4 text-white/50">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
