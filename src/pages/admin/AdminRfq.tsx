import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, FileText, MessageCircle, CheckCircle2, XCircle } from 'lucide-react';
import { whatsappLink } from '@/lib/utils';

interface RfqItem {
  id: string;
  name_ar: string;
  name_en: string | null;
  sku: string | null;
  quantity: number;
  target_price: number | null;
}

interface RfqQuote {
  id: string;
  reference: string;
  contact_name: string;
  contact_phone: string;
  city: string | null;
  notes: string | null;
  status: string;
  quoted_total: number | null;
  created_at: string;
  rfq_items: RfqItem[];
}

const STATUS_AR: Record<string, string> = {
  open: 'جديد',
  quoted: 'تم الرد بسعر',
  accepted: 'مقبول',
  closed: 'مغلق',
};

export default function AdminRfq() {
  const [quotes, setQuotes] = useState<RfqQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('rfq_quotes')
      .select('*, rfq_items(*)')
      .order('created_at', { ascending: false })
      .limit(50);
    setQuotes((data as RfqQuote[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (quote: RfqQuote, status: string) => {
    const raw = totals[quote.id];
    const parsed = raw != null && raw.trim() !== '' ? Number(raw) : quote.quoted_total;
    await supabase
      .from('rfq_quotes')
      .update({ status, quoted_total: parsed != null && !Number.isNaN(parsed) && parsed >= 0 ? parsed : quote.quoted_total })
      .eq('id', quote.id);
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-white">طلبات عروض الأسعار (RFQ)</h2>
        <p className="text-xs text-silver-400">مراجعة طلبات التجار والزوار والرد بسعر رسمي.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={26} className="animate-spin text-gold-400" /></div>
      ) : quotes.length === 0 ? (
        <div className="card-dark p-10 text-center">
          <FileText size={34} className="mx-auto text-silver-500" />
          <p className="mt-3 text-sm font-bold text-silver-300">لا توجد طلبات بعد</p>
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.map((q) => (
            <div key={q.id} className="card-dark space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-white" dir="ltr">{q.reference}</p>
                  <p className="text-[11px] text-silver-400">
                    {q.contact_name} — <span dir="ltr">{q.contact_phone}</span>
                    {q.city ? ` — ${q.city}` : ''} — {new Date(q.created_at).toLocaleDateString('ar')}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                  q.status === 'open' ? 'bg-orange-500/15 text-orange-400' : 'bg-emerald-500/15 text-emerald-400'
                }`}>
                  {STATUS_AR[q.status] || q.status}
                </span>
              </div>

              <div className="rounded-lg bg-navy-900 p-3">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-silver-500">
                      <th className="pb-1 text-start font-bold">المنتج</th>
                      <th className="pb-1 text-center font-bold">SKU</th>
                      <th className="pb-1 text-center font-bold">الكمية</th>
                      <th className="pb-1 text-center font-bold">سعر مستهدف</th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.rfq_items?.map((it) => (
                      <tr key={it.id} className="border-t border-navy-800 text-silver-300">
                        <td className="py-1.5 pe-2 font-bold">{it.name_ar}</td>
                        <td className="py-1.5 text-center" dir="ltr">{it.sku || '—'}</td>
                        <td className="py-1.5 text-center font-extrabold text-gold-400">{it.quantity}</td>
                        <td className="py-1.5 text-center" dir="ltr">{it.target_price != null ? `$${it.target_price}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {q.notes && <p className="text-[11px] leading-5 text-silver-400">ملاحظات: {q.notes}</p>}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  placeholder="الإجمالي (دولار)"
                  value={totals[q.id] ?? q.quoted_total ?? ''}
                  onChange={(e) => setTotals((t) => ({ ...t, [q.id]: e.target.value }))}
                  className="input-emp !w-36 !py-1.5 text-xs"
                  dir="ltr"
                />
                <button
                  onClick={() => updateStatus(q, 'quoted')}
                  className="btn-gold !py-1.5 text-xs"
                >
                  <CheckCircle2 size={13} /> حفظ ورد بسعر
                </button>
                <button
                  onClick={() => updateStatus(q, 'closed')}
                  className="btn-outline !py-1.5 text-xs !text-red-400 hover:!border-red-500"
                >
                  <XCircle size={13} /> إغلاق
                </button>
                <a
                  href={whatsappLink(q.contact_phone.startsWith('967') ? q.contact_phone : `967${q.contact_phone.replace(/[^0-9]/g, '')}`, `عرض السعر ${q.reference} جاهز — الأزرق لزينة السيارات`)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline !py-1.5 text-xs !text-emerald-400 hover:!border-emerald-500"
                >
                  <MessageCircle size={13} /> واتساب
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
