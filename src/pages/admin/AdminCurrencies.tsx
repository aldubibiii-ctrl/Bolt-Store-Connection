import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import type { Currency } from '@/lib/types';
import { Loader2, RefreshCw } from 'lucide-react';

export default function AdminCurrencies() {
  const { lang } = useApp();
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => {
    supabase.from('currencies').select('*').order('sort_order').then(({ data }) => {
      setCurrencies(data || []);
      const next: Record<string, string> = {};
      (data || []).forEach((c) => (next[c.code] = String(c.rate)));
      setRates(next);
    });
  };

  useEffect(() => load(), []);

  const save = async (code: string) => {
    setBusy(true);
    const rate = Number(rates[code]);
    if (!rate || rate <= 0) {
      setMsg(lang === 'ar' ? 'أدخل سعر صرف صحيحاً' : 'Enter a valid rate');
      setTimeout(() => setMsg(''), 3000);
      setBusy(false);
      return;
    }
    const { error } = await supabase.from('currencies').update({ rate }).eq('code', code);
    if (error) alert(error.message);
    else {
      setMsg(lang === 'ar' ? 'تم تحديث سعر الصرف — حدّث الصفحة لتحديث كل الأسعار' : 'Rate updated — refresh to update all prices');
      setTimeout(() => setMsg(''), 3000);
      load();
    }
    setBusy(false);
  };

  return (
    <div>
      <h1 className="mb-2 text-xl font-extrabold text-white">{lang === 'ar' ? 'العملات وأسعار الصرف' : 'Currencies & Exchange Rates'}</h1>
      <p className="mb-6 text-xs leading-6 text-silver-400">
        {lang === 'ar'
          ? 'الأسعار مُعبَّر عنها بوحدات العملة مقابل وحدة واحدة من العملة الأساسية (الدولار). مثلاً 3.75 يعني أن الدولار الواحد = 3.75 ريال سعودي.'
          : 'Rates are expressed as currency units per 1 unit of the base currency (USD). E.g. 3.75 means 1 USD = 3.75 SAR.'}
      </p>

      {msg && <p className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">{msg}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {currencies.map((c) => (
          <div key={c.code} className="card-dark p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">{lang === 'ar' ? c.name_ar : c.name_en}</h3>
                <p className="text-[11px] text-silver-500">{c.code}</p>
              </div>
              {c.is_base && (
                <span className="rounded-full bg-gold-500/20 px-2.5 py-0.5 text-[10px] font-bold text-gold-300">
                  {lang === 'ar' ? 'العملة الأساسية' : 'Base currency'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.000001"
                min="0"
                dir="ltr"
                className="input-emp !py-2 !text-xs"
                value={rates[c.code] ?? ''}
                onChange={(e) => setRates({ ...rates, [c.code]: e.target.value })}
                disabled={c.is_base}
              />
              <button onClick={() => save(c.code)} disabled={busy || c.is_base} className="btn-gold !py-2 !text-xs shrink-0">
                {busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                {lang === 'ar' ? 'تحديث' : 'Update'}
              </button>
            </div>
            {c.updated_at && (
              <p className="mt-2 text-[10px] text-silver-500">
                {lang === 'ar' ? 'آخر تحديث:' : 'Last updated:'}{' '}
                {new Date(c.updated_at).toLocaleString(lang === 'ar' ? 'ar-YE' : 'en-GB', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
