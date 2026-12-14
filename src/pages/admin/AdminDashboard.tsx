import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { formatPrice } from '@/lib/utils';
import type { Order, Product } from '@/lib/types';
import { Package, ShoppingCart, TrendingUp, DollarSign, Store, FileText, Boxes } from 'lucide-react';

export default function AdminDashboard() {
  const { lang, currency, currencies } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pendingMerchants, setPendingMerchants] = useState(0);
  const [openRfqs, setOpenRfqs] = useState(0);

  useEffect(() => {
    supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => setOrders(data || []));
    supabase.rpc('get_admin_products', { p_limit: 1000, p_offset: 0 }).then(({ data }) => setProducts((data as Product[]) || []));
    supabase.from('merchant_applications').select('id, status').eq('status', 'pending').then(({ data }) => setPendingMerchants(data?.length || 0));
    supabase.from('rfq_quotes').select('id, status').in('status', ['open', 'quoted']).then(({ data }) => setOpenRfqs(data?.length || 0));
  }, []);

  const newOrders = orders.filter((o) => o.status === 'new').length;
  const totalRevenueUsd = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => (o.exchange_rate ? sum + o.total / o.exchange_rate : sum), 0);
  const revenue = currency ? totalRevenueUsd * currency.rate : 0;

  const stats = [
    { icon: ShoppingCart, label: lang === 'ar' ? 'الطلبات' : 'Orders', value: String(orders.length) },
    { icon: Package, label: lang === 'ar' ? 'منتجات منشورة' : 'Published products', value: String(products.filter((p) => p.status === 'published').length) },
    { icon: TrendingUp, label: lang === 'ar' ? 'طلبات جديدة' : 'New orders', value: String(newOrders) },
    { icon: DollarSign, label: lang === 'ar' ? 'الإيرادات' : 'Revenue', value: currency ? formatPrice(revenue, currency) : '—' },
    { icon: Store, label: lang === 'ar' ? 'تجار بانتظار الاعتماد' : 'Pending merchants', value: String(pendingMerchants) },
    { icon: FileText, label: lang === 'ar' ? 'طلبات RFQ نشطة' : 'Active RFQs', value: String(openRfqs) },
    { icon: Boxes, label: lang === 'ar' ? 'منتجات بأسعار جملة' : 'Products w/ wholesale', value: String(products.filter((p) => (p as unknown as { wholesale_price: number | null }).wholesale_price != null).length) },
  ];

  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold text-white">
        {lang === 'ar' ? 'لوحة التحكم' : 'Dashboard'}
      </h1>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div key={i} className="card-dark p-5">
            <s.icon size={20} className="mb-3 text-gold-400" />
            <p className="text-lg font-black text-white">{s.value}</p>
            <p className="text-[11px] text-silver-400">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="card-dark overflow-hidden">
        <h2 className="border-b border-navy-800 p-4 text-sm font-extrabold text-gold-400">
          {lang === 'ar' ? 'أحدث الطلبات' : 'Recent Orders'}
        </h2>
        {orders.length === 0 ? (
          <p className="p-6 text-xs text-silver-500">{lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-navy-800 text-silver-400">
                  <th className="p-3 text-start">#</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 8).map((o) => {
                  const cur = currencies.find((c) => c.code === o.currency_code);
                  return (
                    <tr key={o.id} className="border-b border-navy-800/50 text-silver-200">
                      <td className="p-3 font-bold text-gold-400">{o.order_number}</td>
                      <td className="p-3">{o.customer_name}</td>
                      <td className="p-3">{cur ? formatPrice(o.total, cur) : o.total}</td>
                      <td className="p-3">{o.status}</td>
                      <td className="p-3 text-silver-500">{new Date(o.created_at).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
