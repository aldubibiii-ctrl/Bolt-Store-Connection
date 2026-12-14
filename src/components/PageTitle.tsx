import { useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { BRAND_NAME_AR, BRAND_NAME_EN } from '@/lib/brand';

export default function PageTitle({
  titleKey,
  fallback,
  titleAr,
  titleEn,
}: {
  titleKey?: string;
  fallback?: string;
  titleAr?: string;
  titleEn?: string;
}) {
  const { lang } = useApp();

  useEffect(() => {
    const custom = lang === 'ar' ? titleAr : titleEn;
    if (custom) {
      document.title = `${custom} | ${lang === 'ar' ? BRAND_NAME_AR : BRAND_NAME_EN}`;
      return;
    }
    document.title = titleKey
      ? `${titleKey} | ${lang === 'ar' ? BRAND_NAME_AR : BRAND_NAME_EN}`
      : fallback || (lang === 'ar' ? BRAND_NAME_AR : BRAND_NAME_EN);
  }, [titleKey, fallback, titleAr, titleEn, lang]);

  return null;
}
