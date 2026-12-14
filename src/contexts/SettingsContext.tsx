import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import type { SiteSettings } from '../lib/types';
import { FALLBACK_SETTINGS } from '../lib/utils';
import { BRAND_LOGO_URL } from '../lib/brand';

const SettingsContext = createContext<SiteSettings>(FALLBACK_SETTINGS);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);

  useEffect(() => {
    supabase
      .from('settings')
      .select('value')
      .eq('key', 'site')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) {
          const logoUrl = BRAND_LOGO_URL;
          setSettings({ ...FALLBACK_SETTINGS, ...data.value, logo_url: logoUrl });
        }
      });
  }, []);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
