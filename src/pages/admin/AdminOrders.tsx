import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { formatPrice } from '@/lib/utils';
import type { Order } from '@/lib/types';
import { ChevronDown, Download } from 'lucide-react';

const STATUSES = ['new', 'confirmed', 'processing', 'completed', 'cancelled'] as const;

export default function AdminOrders() {
  const { lang, currencies } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [items, setItems] = useState<Record<string, { name_ar: string; name_en: string; unit_price: number; quantity: number }[]>>({});

  const load = () => {
    supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => setOrders(data || []));
  };

  useEffect(() => load(), []);

  const loadItems = async (orderId: string) => {
    if (items[orderId]) return;
    const { data } = await supabase.from('order_items').select('*').eq('order_id', orderId);
    setItems((prev) => ({ ...prev, [orderId]: data || [] }));
  };

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) alert(error.message);
    load();
  };

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = 'order_number,customer_name,phone,total,currency,status,date\n';
    const rows = orders
      .map((o) => [o.order_number, o.customer_name, o.customer_phone, o.total, o.currency_code, o.status, o.created_at].map(esc).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const statusLabels: Record<string, { ar: string; en: string }> = {
    new: { ar: 'جديد', en: 'New' },
    confirmed: { ar: 'مؤكد', en: 'Confirmed' },
    processing: { ar: 'قيد التنفيذ', en: 'Processing' },
    completed: { ar: 'مكتمل', en: 'Completed' },
    cancelled: { ar: 'ملغي', en: 'Cancelled' },
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-xl font-extrabold text-white">{lang === 'ar' ? 'الطلبات' : 'Orders'}</h1>
        <button onClick={exportCsv} className="btn-dark ms-auto !py-2 !text-xs">
          <Download size={14} />
          {lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}
        </button>
      </div>

      <div className="space-y-3">
        {orders.length === 0 && (
          <p className="card-dark p-6 text-xs text-silver-500">{lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}</p>
        )}
        {orders.map((o) => {
          const cur = currencies.find((c) => c.code === o.currency_code);
          return (
            <div key={o.id} className="card-dark overflow-hidden">
              <button
                onClick={() => {
                  setExpanded(expanded === o.id ? null : o.id);
                  loadItems(o.id);
                }}
                className="flex w-full flex-wrap items-center gap-3 p-4 text-start"
              >
                <span className="text-xs font-black text-gold-400">{o.order_number}</span>
                <span className="text-xs font-bold text-white">{o.customer_name}</span>
                <span className="text-[11px] text-silver-400" dir="ltr">{o.customer_phone}</span>
                <span className="text-xs font-extrabold text-silver-100">{cur ? formatPrice(o.total, cur) : o.total}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  o.status === 'new' ? 'bg-gold-500/20 text-gold-300' :
                  o.status === 'cancelled' ? 'bg-red-500/20 text-red-300' :
                  'bg-emerald-500/20 text-emerald-300'
                }`}>
                  {statusLabels[o.status][lang]}
                </span>
                <span className="text-[11px] text-silver-500">{new Date(o.created_at).toLocaleDateString()}</span>
                <ChevronDown size={14} className={`ms-auto text-silver-500 transition ${expanded === o.id ? 'rotate-180' : ''}`} />
              </button>

              {expanded === o.id && (
                <div className="border-t border-navy-800 p-4">
                  <div className="mb-4 grid gap-3 text-[11px] text-silver-300 sm:grid-cols-2">
                    <p><span className="font-bold text-silver-400">{lang === 'ar' ? 'العنوان' : 'Address'}:</span> {o.address || '—'}</p>
                    <p><span className="font-bold text-silver-400">{lang === 'ar' ? 'الاستلام' : 'Delivery'}:</span> {o.delivery_method}</p>
                    <p><span className="font-bold text-silver-400">{lang === 'ar' ? 'الدفع' : 'Payment'}:</span> {o.payment_method}</p>
                    <p><span className="font-bold text-silver-400">{lang === 'ar' ? 'سعر الصرف' : 'Exchange rate'}:</span> {o.exchange_rate} ({o.currency_code})</p>
                    {o.notes && <p className="sm:col-span-2"><span className="font-bold text-silver-400">{lang === 'ar' ? 'ملاحظات' : 'Notes'}:</span> {o.notes}</p>}
                  </div>
                  <div className="mb-4 space-y-1.5">
                    {(items[o.id] || []).map((it, i) => (
                      <div key={i} className="flex justify-between text-xs text-silver-200">
                        <span>{lang === 'ar' ? it.name_ar : it.name_en} × {it.quantity}</span>
                        <span className="font-bold">{it.unit_price * it.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(o.id, s)}
                        className={`rounded-full px-3 py-1 text-[10px] font-bold transition ${
                          o.status === s ? 'bg-gold-500 text-navy-950' : 'border border-navy-600 text-silver-300 hover:border-gold-500/50'
                        }`}
                      >
                        {statusLabels[s][lang]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
