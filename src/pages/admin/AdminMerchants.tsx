import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, Store, CheckCircle2, XCircle, Clock, Phone, MapPin, Briefcase, MessageCircle } from 'lucide-react';
import { whatsappLink } from '@/lib/utils';

interface Application {
  id: string;
  user_id: string;
  shop_name: string;
  owner_name: string;
  phone: string;
  city: string;
  shop_address: string | null;
  activity_type: string;
  whatsapp: string | null;
  notes: string | null;
  status: string;
  review_notes: string | null;
  created_at: string;
}

const ACTIVITY_AR: Record<string, string> = {
  accessories: 'زينة سيارات',
  upholstery: 'تنجيد سيارات',
  distributor: 'موزع',
  wholesaler: 'تاجر جملة',
};

const STATUS_AR: Record<string, string> = {
  pending: 'بانتظار المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export default function AdminMerchants() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');

  const load = async () => {
    setLoading(true);
    let query = supabase
      .from('merchant_applications')
      .select('*')
      .order('created_at', { ascending: false });
    if (filter === 'pending') query = query.eq('status', 'pending');
    const { data } = await query;
    setApps(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const decide = async (app: Application, approve: boolean) => {
    setBusyId(app.id);
    const { error } = await supabase.rpc('approve_merchant_application', {
      p_application_id: app.id,
      p_approve: approve,
      p_review_notes: null,
    });
    if (error) alert('تعذر تنفيذ القرار — حاول مجدداً.');
    await load();
    setBusyId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white">اعتماد التجار</h2>
          <p className="text-xs text-silver-400">
            مراجعة طلبات الانضمام واعتمادها لتفعيل أسعار الجملة.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl bg-navy-900 p-1">
          {(['pending', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                filter === f ? 'bg-gold-500 text-navy-950' : 'text-silver-300 hover:text-white'
              }`}
            >
              {f === 'pending' ? 'قيد الانتظار' : 'الكل'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={26} className="animate-spin text-gold-400" /></div>
      ) : apps.length === 0 ? (
        <div className="card-dark p-10 text-center">
          <Store size={34} className="mx-auto text-silver-500" />
          <p className="mt-3 text-sm font-bold text-silver-300">لا توجد طلبات {filter === 'pending' ? 'قيد الانتظار' : ''} حالياً</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {apps.map((app) => (
            <div key={app.id} className="card-dark space-y-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-500/10">
                    <Store size={18} className="text-gold-400" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white">{app.shop_name}</p>
                    <p className="text-[11px] text-silver-400">{app.owner_name}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                  app.status === 'pending'
                    ? 'bg-orange-500/15 text-orange-400'
                    : app.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-red-500/15 text-red-400'
                }`}>
                  {STATUS_AR[app.status] || app.status}
                </span>
              </div>

              <div className="grid gap-1.5 text-[11px] text-silver-300 sm:grid-cols-2">
                <span className="flex items-center gap-1.5"><Phone size={12} className="text-gold-400" /><span dir="ltr">{app.phone}</span></span>
                <span className="flex items-center gap-1.5"><MapPin size={12} className="text-gold-400" />{app.city}{app.shop_address ? ` — ${app.shop_address}` : ''}</span>
                <span className="flex items-center gap-1.5"><Briefcase size={12} className="text-gold-400" />{ACTIVITY_AR[app.activity_type] || app.activity_type}</span>
                {app.whatsapp && (
                  <a
                    href={whatsappLink(app.whatsapp.startsWith('966') || app.whatsapp.startsWith('967') ? app.whatsapp : `967${app.whatsapp.replace(/[^0-9]/g, '')}`, 'مرحباً، بخصوص طلب انضمامك إلى الأزرق لزينة السيارات')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 font-bold text-emerald-400 hover:text-emerald-300"
                  >
                    <MessageCircle size={12} /> واتساب التاجر
                  </a>
                )}
              </div>

              {app.notes && <p className="rounded-lg bg-navy-900 px-3 py-2 text-[11px] leading-5 text-silver-300">{app.notes}</p>}

              <div className="flex gap-2 pt-1">
                {app.status === 'pending' ? (
                  <>
                    <button
                      onClick={() => decide(app, true)}
                      disabled={busyId === app.id}
                      className="btn-gold flex flex-1 items-center justify-center gap-1.5 !py-2 text-xs"
                    >
                      {busyId === app.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      اعتماد التاجر
                    </button>
                    <button
                      onClick={() => decide(app, false)}
                      disabled={busyId === app.id}
                      className="btn-outline flex items-center justify-center gap-1.5 !py-2 text-xs !text-red-400 hover:!border-red-500"
                    >
                      <XCircle size={14} /> رفض
                    </button>
                  </>
                ) : (
                  <span className="flex items-center gap-1.5 text-[11px] text-silver-500">
                    <Clock size={12} /> تمت المراجعة — {STATUS_AR[app.status]}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
