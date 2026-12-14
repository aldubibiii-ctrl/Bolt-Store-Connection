import { useEffect, useState } from 'react';
import { ArrowUp, MessageCircle } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import { whatsappLink } from '@/lib/utils';

export default function FloatingButtons() {
  const { lang } = useApp();
  const settings = useSettings();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const waMsg = lang === 'ar' ? 'مرحباً، أود الاستفسار عن منتجاتكم' : 'Hello, I would like to ask about your products';

  return (
    <div className="fixed bottom-4 end-4 z-50 flex flex-col gap-2.5">
      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-azraq-200 bg-white text-azraq-700 shadow-lg transition hover:bg-azraq-50 hover:text-orange-500"
          aria-label={lang === 'ar' ? 'العودة للأعلى' : 'Back to top'}
        >
          <ArrowUp size={18} />
        </button>
      )}
      <a
        href={whatsappLink(settings.whatsapp, waMsg)}
        target="_blank"
        rel="noreferrer"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-[#25D366]/30 transition hover:scale-105 active:scale-95"
        aria-label="WhatsApp"
      >
        <MessageCircle size={26} className="fill-white" />
      </a>
    </div>
  );
}
