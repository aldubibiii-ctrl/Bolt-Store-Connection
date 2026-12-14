import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store, LogOut, Loader2, CheckCircle2, Clock, XCircle, ShieldCheck, Package, FileText, FileSpreadsheet,
} from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

interface Application {
  id: string;
  shop_name: string;
  status: string;
  reviewed_at: string | null;
  review_notes: string | null;
}

const STATUS_BADGE: Record<string, { label: string; cls: string; icon: typeof Clock }> = {
  pending: { label: 'بانتظار موافقة الإدارة', cls: 'bg-orange-50 text-orange-700 border-orange-200', icon: Clock },
  approved: { label: 'حسابك معتمد — أسعار الجملة ظاهرة', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  suspended: { label: 'الحساب موقوف مؤقتاً — تواصل مع الإدارة', cls: 'bg-red-50 text-red-700 border-red-200', icon: XCircle },
  rejected: { label: 'تم رفض الطلب — تواصل معنا عبر واتساب', cls: 'bg-red-50 text-red-700 border-red-200', icon: XCircle },
  none: { label: 'لا يوجد طلب انضمام بعد', cls: 'bg-azraq-50 text-azraq-700 border-azraq-200', icon: Store },
  admin: { label: 'حساب إدارة', cls: 'bg-azraq-50 text-azraq-700 border-azraq-200', icon: ShieldCheck },
};

export default function AccountPage() {
  const { user, loading, merchantStatus, signOut } = useAuth();
  const [application, setApplication] = useState<Application | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('merchant_applications')
      .select('id, shop_name, status, reviewed_at, review_notes')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setApplication(data));
  }, [user]);

  if (loading) {
    return (
      <div className="container-emp flex justify-center py-24">
        <Loader2 size={30} className="animate-spin text-azraq-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-emp py-16">
        <PageTitle titleAr="حسابي" titleEn="My account" />
        <div className="mx-auto max-w-md rounded-2xl border border-azraq-100 bg-white p-8 text-center shadow-sm">
          <Store size={40} className="mx-auto text-azraq-500" />
          <h1 className="mt-3 text-lg font-extrabold text-azraq-950">سجّل الدخول للوصول إلى حسابك</h1>
          <p className="mt-2 text-xs leading-6 text-azraq-600">
            بوابة التجار: دخول التجار المسجلين أو تسجيل محل جديد.
          </p>
          <Link to="/merchant" className="btn-gold mt-5 inline-flex">دخول / تسجيل تاجر</Link>
        </div>
      </div>
    );
  }

  const badge = STATUS_BADGE[merchantStatus] || STATUS_BADGE.none;
  const BadgeIcon = badge.icon;

  return (
    <div className="container-emp py-10">
      <PageTitle titleAr="حسابي" titleEn="My account" />
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-azraq-50">
                <Store size={20} className="text-azraq-600" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-azraq-950">{application?.shop_name || user.email}</p>
                <p className="text-xs text-azraq-500" dir="ltr">{user.email}</p>
              </div>
            </div>
            <button onClick={() => signOut()} className="btn-outline !px-3 !py-2 text-xs">
              <LogOut size={14} /> خروج
            </button>
          </div>
          <div className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${badge.cls}`}>
            <BadgeIcon size={15} /> {badge.label}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link to="/products" className="flex items-center gap-3 rounded-2xl border border-azraq-100 bg-white p-5 shadow-sm transition hover:border-orange-300">
            <Package size={20} className="text-orange-500" />
            <span className="text-sm font-extrabold text-azraq-900">كتالوج الجملة</span>
          </Link>
          <Link to="/rfq" className="flex items-center gap-3 rounded-2xl border border-azraq-100 bg-white p-5 shadow-sm transition hover:border-orange-300">
            <FileText size={20} className="text-orange-500" />
            <span className="text-sm font-extrabold text-azraq-900">طلب عرض سعر (RFQ)</span>
          </Link>
          <Link to="/catalog" className="flex items-center gap-3 rounded-2xl border border-azraq-100 bg-white p-5 shadow-sm transition hover:border-orange-300">
            <FileSpreadsheet size={20} className="text-orange-500" />
            <span className="text-sm font-extrabold text-azraq-900">كتالوج PDF للمشاركة</span>
          </Link>
          {merchantStatus === 'admin' && (
            <Link to="/admin" className="flex items-center gap-3 rounded-2xl border border-azraq-100 bg-white p-5 shadow-sm transition hover:border-orange-300">
              <ShieldCheck size={20} className="text-orange-500" />
              <span className="text-sm font-extrabold text-azraq-900">لوحة الإدارة</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
