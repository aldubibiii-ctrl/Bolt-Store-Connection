import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import type { Currency } from '../lib/types';
import type { Lang } from '../lib/i18n';

interface AppCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  currency: Currency | null;
  setCurrencyCode: (c: string) => void;
  currencies: Currency[];
}

const AppContext = createContext<AppCtx>({
  lang: 'ar',
  setLang: () => {},
  currency: null,
  setCurrencyCode: () => {},
  currencies: [],
});

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('emp_lang') as Lang) || 'ar');
  const [currencyCode, setCurrencyCodeState] = useState<string>(
    () => localStorage.getItem('emp_currency') || 'YER_OLD'
  );
  const [currencies, setCurrencies] = useState<Currency[]>([]);

  useEffect(() => {
    supabase
      .from('currencies')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => setCurrencies(data || []));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('emp_lang', lang);
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const setCurrencyCode = (c: string) => {
    setCurrencyCodeState(c);
    localStorage.setItem('emp_currency', c);
  };

  const currency = currencies.find((c) => c.code === currencyCode) || currencies[0] || null;

  return (
    <AppContext.Provider value={{ lang, setLang, currency, setCurrencyCode, currencies }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
