import { Link } from 'react-router-dom';
import { FileText, ShieldCheck, RefreshCcw, Lock, Handshake, MapPin, Phone, MessageCircle } from 'lucide-react';
import PageTitle from '@/components/PageTitle';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import { BRAND_CONTACT_NUMBERS } from '@/lib/brand';
import { whatsappLink } from '@/lib/utils';

type PolicyKind = 'sales' | 'terms' | 'privacy';

const POLICIES: Record<PolicyKind, { titleAr: string; titleEn: string; icon: typeof FileText }> = {
  sales: { titleAr: 'سياسة البيع والاستبدال', titleEn: 'Sales & Return Policy', icon: RefreshCcw },
  terms: { titleAr: 'شروط التعامل', titleEn: 'Terms of Business', icon: Handshake },
  privacy: { titleAr: 'سياسة الخصوصية', titleEn: 'Privacy Policy', icon: ShieldCheck },
};

export default function PolicyPage({ kind }: { kind: PolicyKind }) {
  const { lang } = useApp();
  const settings = useSettings();
  const ar = lang === 'ar';
  const meta = POLICIES[kind];

  const H = ({ children }: { children: React.ReactNode }) => (
    <h3 className="mt-6 mb-2 flex items-center gap-2 text-sm font-extrabold text-azraq-900">
      <span className="h-4 w-1 rounded-full bg-orange-500" />
      {children}
    </h3>
  );
  const P = ({ children }: { children: React.ReactNode }) => (
    <p className="mb-2 text-sm leading-7 text-azraq-700">{children}</p>
  );

  return (
    <div className="container-emp max-w-3xl py-12">
      <PageTitle titleAr={meta.titleAr} titleEn={meta.titleEn} />
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-azraq-50">
          <meta.icon size={22} className="text-azraq-600" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-azraq-950">{ar ? meta.titleAr : meta.titleEn}</h1>
          <p className="text-xs text-azraq-500">{ar ? 'الأزرق لزينة السيارات — جملة وتجهيزات' : "AL'AZRAQ CAR ACCESSORIES — Wholesale"}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm sm:p-8">
        {kind === 'sales' && (
          <>
            <H>{ar ? 'الفاتورة والدفع' : 'Invoices & Payment'}</H>
            <P>{ar ? 'يتم تأكيد الطلب عبر واتساب أو الهاتف، وتُصدر فاتورة رسمية بالعملة المتفق عليها (دولار، ريال سعودي، أو ريال يمني). الدفع نقداً عند الاستلام أو تحويل بنكي حسب الاتفاق مع إدارة المبيعات.' : 'Orders are confirmed via WhatsApp or phone, and an official invoice is issued in the agreed currency (USD, SAR, or YER). Payment is cash on delivery or bank transfer as agreed with the sales team.'}</P>
            <H>{ar ? 'الاستبدال والإرجاع' : 'Exchange & Returns'}</H>
            <P>{ar ? 'يمكن استبدال أي منتج خلال 3 أيام من الاستلام بشرط أن يكون بحالته الأصلية مع التغليف الكامل وغير مستخدم أو مركّب. المنتجات الكهربائية والإلكترونية تُستبدل فقط في حالة عيب مصنع.' : 'Products can be exchanged within 3 days of receipt, provided they are in original condition with complete packaging and unused/uninstalled. Electrical and electronic products are exchanged only for manufacturing defects.'}</P>
            <P>{ar ? 'لا يشمل الإرجاع: القطع المركّبة سابقاً، المتبقية من الطلبات الخاصة (التجهيزات حسب الطلب)، والمنتجات المصنوعة بخصم خاص.' : 'Returns do not cover: previously installed items, custom/bespoke build orders, and specially discounted products.'}</P>
            <H>{ar ? 'الضمان' : 'Warranty'}</H>
            <P>{ar ? 'يخضع الضمان لشركة المصنّع أو المورد الأصلي، ويتم مساعدة عملاء الجملة في التواصل مع الجهة المسؤولة عن الضمان.' : 'Warranty follows the manufacturer or original supplier, and we assist wholesale customers in contacting the responsible party.'}</P>
          </>
        )}
        {kind === 'terms' && (
          <>
            <H>{ar ? 'طبيعة النشاط' : 'Nature of Business'}</H>
            <P>{ar ? 'الأزرق لزينة السيارات متجر جملة وتجهيزات مخصص لتجار ومحلات زينة السيارات والأفراد. الأسعار المعروضة بالتجزئة قابلة للتغيير، وأسعار الجملة والكميات الكبيرة تظهر حصراً للتجار المعتمدين بعد الموافقة على طلب التسجيل كتاجر.' : "AL'AZRAQ CAR ACCESSORIES is a wholesale supplier serving car-accessory shops and individuals. Retail prices are subject to change; wholesale and bulk tier prices are visible exclusively to approved merchants after their registration request is approved."}</P>
            <H>{ar ? 'الحد الأدنى للطلب' : 'Minimum Order Quantity'}</H>
            <P>{ar ? 'بعض المنتجات لها حد أدنى للطلب (كرتون أو دستة أو كمية) ويظهر بوضوح في صفحة المنتج. طلبات الكميات الكبيرة وتجهيزات المحلات تُسعَّر عبر طلب عرض سعر (RFQ) أو عبر واتساب.' : 'Some products carry a minimum order quantity (carton/dozen/bulk) shown on the product page. Bulk and shop-supply orders are priced via RFQ or WhatsApp.'}</P>
            <H>{ar ? 'التوفر والشحن' : 'Availability & Shipping'}</H>
            <P>{ar ? 'يُشترط تأكيد توفر الكمية قبل إتمام الطلب. الشحن لكل المحافظات عبر شركات النقل المعتمدة وتُحسب تكلفته حسب الوزن والمحافظة، ويكون على حساب المشتري إلا إذا اتُّفق على غير ذلك.' : 'Quantity availability is confirmed before an order is finalized. Shipping to all governorates via approved carriers is calculated by weight and destination and paid by the buyer unless otherwise agreed.'}</P>
            <H>{ar ? 'الاستخدام الحصري للأسعار' : 'Price Protection'}</H>
            <P>{ar ? 'أسعار الجملة الممنوحة للتجار المعتمدين مخصصة لاستخدامهم التجاري ولا يجوز نشرها أو مشاركتها خارج نطاق الاتفاق.' : 'Wholesale prices granted to approved merchants are for their own trade use and may not be published or shared outside the agreed scope.'}</P>
          </>
        )}
        {kind === 'privacy' && (
          <>
            <H>{ar ? 'البيانات التي نجمعها' : 'Data We Collect'}</H>
            <P>{ar ? 'نجمع الاسم ورقم الهاتف والمدينة وعناوين التواصل عند إنشاء طلب أو طلب عرض سعر أو التسجيل كتاجر، ولا نطلب أي بيانات بنكية عبر الموقع.' : 'We collect your name, phone number, city, and contact details when you place an order, request a quote, or register as a merchant. We never ask for bank details through the website.'}</P>
            <H>{ar ? 'كيف نستخدم البيانات' : 'How We Use Data'}</H>
            <P>{ar ? 'تُستخدم بياناتك فقط لمعالجة الطلبات، والرد على طلبات عروض الأسعار، ومراجعة طلبات التسجيل كتاجر، والتواصل معك بخصوص طلبك. لا نبيع بياناتك لأي طرف ثالث.' : 'Your data is used only to process orders, respond to quote requests, review merchant registrations, and contact you about your order. We never sell your data to third parties.'}</P>
            <H>{ar ? 'حماية البيانات' : 'Data Protection'}</H>
            <P>{ar ? 'بياناتك محفوظة في قاعدة بيانات محمية بصلاحيات وصول مشددة، ولا يمكن لأي زائر الوصول إلى بيانات التجار أو الطلبات. يمكنك طلب حذف بياناتك في أي وقت عبر التواصل معنا.' : 'Your data is stored in a database with strict access controls; no visitor can access merchant or order data. You may request deletion of your data at any time by contacting us.'}</P>
          </>
        )}

        <div className="mt-8 border-t border-azraq-100 pt-5">
          <H>{ar ? 'التواصل' : 'Contact'}</H>
          <p className="flex items-center gap-2 text-sm text-azraq-700"><MapPin size={15} className="text-azraq-500" /> {ar ? settings.address_ar : settings.address_en}</p>
          <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-azraq-700" dir="ltr">
            {BRAND_CONTACT_NUMBERS.slice(0, 3).map((n) => (
              <span key={n} className="inline-flex items-center gap-1.5"><Phone size={14} className="text-azraq-500" />{n}</span>
            ))}
          </p>
          <a href={whatsappLink(settings.whatsapp, ar ? 'مرحباً، لدي استفسار حول السياسات' : 'Hello, I have a question about your policies')} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-700">
            <MessageCircle size={14} /> {ar ? 'تواصل واتساب' : 'WhatsApp us'}
          </a>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 text-xs font-bold">
        {(['sales', 'terms', 'privacy'] as PolicyKind[]).filter((k) => k !== kind).map((k) => (
          <Link key={k} to={`/policy/${k}`} className="rounded-lg border border-azraq-200 bg-white px-4 py-2 text-azraq-700 transition hover:border-orange-400 hover:text-orange-600">
            {ar ? POLICIES[k].titleAr : POLICIES[k].titleEn}
          </Link>
        ))}
      </div>
    </div>
  );
}
