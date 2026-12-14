import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import ProductCard from '@/components/ProductCard';
import AnnouncementBar from '@/components/AnnouncementBar';
import RecentlyViewed from '@/components/RecentlyViewed';
import PageTitle from '@/components/PageTitle';
import type { Category, Product, Testimonial } from '@/lib/types';
import { BRAND_CONTACT_NUMBERS, BRAND_ADDRESS_AR } from '@/lib/brand';
import { whatsappLink } from '@/lib/utils';
import {
  Store, ClipboardList, BadgeCheck, Boxes, Truck, HeadphonesIcon,
  Layers, FileSpreadsheet, ShieldCheck, ArrowLeft, ArrowRight,
  MessageCircle, Phone, MapPin, Star, ChevronLeft, ChevronRight, Warehouse,
} from 'lucide-react';

const catFallbacks: Record<string, string> = {
  decoration: 'https://images.pexels.com/photos/12066287/pexels-photo-12066287.jpeg?auto=compress&cs=tinysrgb&w=800',
  upholstery: 'https://images.pexels.com/photos/6873100/pexels-photo-6873100.jpeg?auto=compress&cs=tinysrgb&w=800',
  protection: 'https://images.pexels.com/photos/17377921/pexels-photo-17377921.jpeg?auto=compress&cs=tinysrgb&w=800',
  nano: 'https://images.pexels.com/photos/6872599/pexels-photo-6872599.jpeg?auto=compress&cs=tinysrgb&w=800',
  suspension: 'https://images.pexels.com/photos/33268786/pexels-photo-33268786.jpeg?auto=compress&cs=tinysrgb&w=800',
  stickers: 'https://images.pexels.com/photos/9784202/pexels-photo-9784202.jpeg?auto=compress&cs=tinysrgb&w=800',
  entertainment: 'https://images.pexels.com/photos/14487132/pexels-photo-14487132.jpeg?auto=compress&cs=tinysrgb&w=800',
  safety: 'https://images.pexels.com/photos/30706152/pexels-photo-30706152.jpeg?auto=compress&cs=tinysrgb&w=800',
  'parts-by-model': 'https://images.pexels.com/photos/6873190/pexels-photo-6873190.jpeg?auto=compress&cs=tinysrgb&w=800',
  accessories: 'https://images.pexels.com/photos/6872573/pexels-photo-6872573.jpeg?auto=compress&cs=tinysrgb&w=800',
};

export default function HomePage() {
  const { lang } = useApp();
  const settings = useSettings();
  const ar = lang === 'ar';
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [tIndex, setTIndex] = useState(0);

  useEffect(() => {
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => setCategories(data || []));
    supabase
      .rpc('get_products_for_catalog', { p_category_id: null, p_subcategory_id: null, p_search: null, p_limit: 24, p_offset: 0 })
      .then(({ data }) => setProducts((data as Product[]) || []));
    supabase.from('testimonials').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => setTestimonials(data || []));
  }, []);

  const newest = products.slice(0, 4);
  const bestSellers = products.slice(4, 8);

  const advantages = [
    { icon: Boxes, ar: 'حد طلب أدنى مرن', en: 'Flexible MOQ', dAr: 'بالقطعة أو الكرتون أو الدستة — بما يناسب رصيد محلك.', dEn: 'Per piece, carton, or dozen — matching your shop\'s cash flow.' },
    { icon: Layers, ar: 'أسعار تدرجية حسب الكمية', en: 'Volume tier pricing', dAr: 'كل ما زادت الكمية، شهد السعر — حتى 4 فئات جملة.', dEn: 'The more you order, the lower the unit price.' },
    { icon: Truck, ar: 'شحن لكل المحافظات', en: 'Nationwide shipping', dAr: 'نوصل لكل المحافظات عبر شركات النقل المعتمدة.', dEn: 'Delivery to all governorates via vetted carriers.' },
    { icon: HeadphonesIcon, ar: 'مدير حساب للمحلات', en: 'Dedicated account support', dAr: 'تواصل مباشر عبر واتساب لتجهيز قوائم الطلب.', dEn: 'Direct WhatsApp line for shop order lists.' },
  ];

  const steps = [
    { icon: Store, titleAr: 'سجّل محلك كتاجر', en: 'Register your shop', dAr: 'املأ نموذج التاجر باسم المحل والمدينة ورقم التواصل.', dEn: 'Fill in the merchant form with your shop, city, and phone.' },
    { icon: BadgeCheck, titleAr: 'اعتماد من الإدارة', en: 'Get approved', dAr: 'نراجع الطلب بسرعة ونمنح حسابك صلاحية أسعار الجملة.', dEn: 'We review quickly and unlock wholesale pricing on your account.' },
    { icon: ClipboardList, titleAr: 'اطلب بالجملة', en: 'Order wholesale', dAr: 'تصفح الكتالوج، أو اطلب عرض سعر للكميات عبر RFQ أو واتساب.', dEn: 'Browse the catalog, or request bulk quotes via RFQ or WhatsApp.' },
  ];

  const waBulk = ar ? 'مرحباً، عندي محل زينة سيارات وأرغب بالتسجيل كتاجر بالجملة' : 'Hello, I own a car accessories shop and want to register as a wholesale merchant';
  const waRfq = ar ? 'مرحباً، أريد عرض سعر لكمية منتجات' : 'Hello, I would like a quote for a bulk order';

  return (
    <div className="bg-white">
      <AnnouncementBar />
      <PageTitle titleKey={ar ? 'الرئيسية' : 'Home'} fallback="AL'AZRAQ CAR ACCESSORIES" />

      {/* ===== Hero — wholesale supplier identity ===== */}
      <section className="relative overflow-hidden bg-gradient-to-b from-azraq-50 via-white to-white">
        <div className="container-emp grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-4 py-1.5 text-[11px] font-extrabold text-orange-600">
              <Warehouse size={14} />
              {ar ? 'مورد جملة معتمد لمحلات زينة السيارات' : 'Approved wholesale supplier for car accessory shops'}
            </span>
            <h1 className="text-3xl font-black leading-[1.25] text-azraq-950 sm:text-5xl sm:leading-[1.2]">
              {ar ? (
                <>
                  مخزون زينة سيارات <span className="text-azraq-600">بأسعار الجملة</span>
                  <span className="mt-2 block text-2xl text-azraq-700 sm:text-3xl">لمحلك… من الرف إلى الرف</span>
                </>
              ) : (
                <>
                  Car accessories stock at <span className="text-azraq-600">wholesale prices</span>
                  <span className="mt-2 block text-2xl text-azraq-700 sm:text-3xl">for your shop — shelf to shelf</span>
                </>
              )}
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-8 text-azraq-700 sm:text-base">
              {ar
                ? 'الأزرق لزينة السيارات مورد متخصص للتاجر والمحل: كرتون ودستة وكميات كبيرة، أسعار تدرجية، وتجهيز قوائم كاملة عبر واتساب. سجّل محلك وسيُفتح لك كامل الأسعار.'
                : "AL'AZRAQ CAR ACCESSORIES is a dedicated B2B supplier: cartons, dozens, bulk tiers, graduated pricing, and full order lists via WhatsApp. Register your shop to unlock all pricing."}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/merchant" className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-600">
                <Store size={17} />
                {ar ? 'سجّل محلك كتاجر' : 'Register as a merchant'}
              </Link>
              <Link to="/rfq" className="inline-flex items-center gap-2 rounded-xl border-2 border-azraq-200 bg-white px-6 py-3 text-sm font-extrabold text-azraq-700 transition hover:border-azraq-500 hover:text-azraq-600">
                <ClipboardList size={17} />
                {ar ? 'اطلب عرض سعر للكميات' : 'Request a bulk quote'}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-bold text-azraq-500">
              <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-orange-500" />{ar ? 'منتجات أصلية 100%' : '100% genuine'}</span>
              <span className="flex items-center gap-1.5"><FileSpreadsheet size={14} className="text-orange-500" />{ar ? 'فواتير رسمية' : 'Official invoices'}</span>
              <span className="flex items-center gap-1.5"><MessageCircle size={14} className="text-orange-500" />{ar ? 'تأكيد الطلب عبر واتساب' : 'Order confirmation via WhatsApp'}</span>
            </div>
          </div>
          <div className="relative">
            <div className="overflow-hidden rounded-3xl border border-azraq-100 shadow-2xl shadow-azraq-900/10">
              <img
                src="https://images.pexels.com/photos/6873100/pexels-photo-6873100.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt={ar ? 'تجهيزات زينة السيارات' : 'Car accessories'}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-5 start-4 rounded-2xl border border-azraq-100 bg-white px-5 py-4 shadow-xl shadow-azraq-900/10 sm:start-8">
              <p className="text-2xl font-black text-orange-500">+2000</p>
              <p className="text-[11px] font-bold text-azraq-600">{ar ? 'منتج في مخزون الجملة' : 'products in wholesale stock'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Wholesale advantages ===== */}
      <section className="border-t border-azraq-50 bg-white py-14">
        <div className="container-emp">
          <h2 className="text-center text-2xl font-black text-azraq-950 sm:text-3xl">{ar ? 'لماذا يشتري التجار من الأزرق؟' : 'Why shops buy from AL\'AZRAQ'}</h2>
          <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-orange-500" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {advantages.map((a) => (
              <div key={a.en} className="group rounded-2xl border border-azraq-100 bg-white p-6 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg hover:shadow-orange-500/10">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-azraq-50 text-azraq-600 transition group-hover:bg-orange-50 group-hover:text-orange-500">
                  <a.icon size={26} />
                </span>
                <h3 className="text-sm font-extrabold text-azraq-950">{ar ? a.ar : a.en}</h3>
                <p className="mt-2 text-xs leading-6 text-azraq-500">{ar ? a.dAr : a.dEn}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Categories ===== */}
      <section className="bg-azraq-950 py-14">
        <div className="container-emp">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black text-white sm:text-3xl">{ar ? 'أقسام الجملة' : 'Wholesale Categories'}</h2>
              <p className="mt-1.5 text-xs font-bold text-azraq-300">{ar ? 'كل ما يحتاجه محلك من الزينة والتجهيزات' : 'Everything your shop needs'}</p>
            </div>
            <Link to="/products" className="flex items-center gap-1.5 rounded-lg border border-azraq-700 px-4 py-2 text-xs font-extrabold text-azraq-200 transition hover:border-orange-400 hover:text-orange-400">
              {ar ? 'تصفح كل المنتجات' : 'View all products'}
              <ArrowLeft size={14} className="rtl:inline ltr:hidden" />
              <ArrowRight size={14} className="ltr:inline rtl:hidden" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={'/products?category=' + cat.slug}
                className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-azraq-800 bg-azraq-900"
              >
                <img
                  src={cat.image_url || catFallbacks[cat.slug] || catFallbacks.accessories}
                  alt={ar ? cat.name_ar : cat.name_en}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-azraq-950 via-azraq-950/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <span className="mb-2 block h-0.5 w-7 bg-orange-500 transition-all duration-300 group-hover:w-full" />
                  <h3 className="text-sm font-extrabold text-white sm:text-base">{ar ? cat.name_ar : cat.name_en}</h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Merchant journey ===== */}
      <section className="bg-white py-14">
        <div className="container-emp">
          <h2 className="text-center text-2xl font-black text-azraq-950 sm:text-3xl">{ar ? 'كيف تصبح تاجراً بالجملة؟' : 'How to become a wholesale merchant'}</h2>
          <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-orange-500" />
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.en} className="relative rounded-2xl border border-azraq-100 bg-azraq-50/50 p-6">
                <span className="absolute end-5 top-4 text-4xl font-black text-azraq-100">{i + 1}</span>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500 text-white">
                  <s.icon size={22} />
                </span>
                <h3 className="text-sm font-extrabold text-azraq-950">{ar ? s.titleAr : s.en}</h3>
                <p className="mt-2 text-xs leading-6 text-azraq-600">{ar ? s.dAr : s.dEn}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link to="/merchant" className="inline-flex items-center gap-2 rounded-xl bg-azraq-600 px-7 py-3 text-sm font-extrabold text-white shadow-lg shadow-azraq-600/25 transition hover:bg-azraq-700">
              <Store size={16} />
              {ar ? 'ابدأ التسجيل الآن' : 'Start registration'}
            </Link>
          </div>
        </div>
      </section>

      {/* ===== Newest ===== */}
      {newest.length > 0 && (
        <section className="border-t border-azraq-50 bg-white py-12">
          <div className="container-emp">
            <SectionRow title={ar ? 'وصل حديثاً' : 'New Arrivals'} action="/products" actionLabel={ar ? 'تصفح المتجر' : 'Shop All'} />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {newest.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* ===== RFQ band ===== */}
      <section className="container-emp py-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-orange-600 via-orange-500 to-orange-400 p-8 sm:p-10">
          <ClipboardList size={150} className="pointer-events-none absolute -top-6 end-4 text-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 className="text-xl font-black text-white sm:text-2xl">{ar ? 'تريد تجهيز محلك بقائمة كاملة؟' : 'Equipping your shop with a full list?'}</h2>
              <p className="mt-2 max-w-lg text-sm leading-7 text-white/90">
                {ar ? 'أرسل لنا قائمة المنتجات والكميات، وسنرد عليك بعرض سعر رسمي للجملة خلال وقت قصير.' : 'Send us your product list and quantities — we reply with an official wholesale quote shortly.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/rfq" className="rounded-xl bg-white px-6 py-3 text-sm font-extrabold text-orange-600 shadow-lg transition hover:bg-orange-50">
                {ar ? 'طلب عرض سعر' : 'Request a quote'}
              </Link>
              <a href={whatsappLink(settings.whatsapp, waRfq)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border-2 border-white/70 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-white/10">
                <MessageCircle size={16} />
                {ar ? 'واتساب' : 'WhatsApp'}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Best sellers ===== */}
      {bestSellers.length > 0 && (
        <section className="container-emp py-10">
          <SectionRow title={ar ? 'الأكثر طلباً من المحلات' : 'Top demand from shops'} action="/products" actionLabel={ar ? 'تصفح المتجر' : 'Shop All'} />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {bestSellers.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* ===== Testimonials ===== */}
      {testimonials.length > 0 && (
        <section className="bg-azraq-50/60 py-14">
          <div className="container-emp">
            <h2 className="text-center text-2xl font-black text-azraq-950 sm:text-3xl">{ar ? 'ماذا يقول عملاؤنا من التجار؟' : 'What our merchants say'}</h2>
            <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-orange-500" />
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {testimonials.slice(0, 3).map((tst) => (
                <div key={tst.id} className="rounded-2xl border border-azraq-100 bg-white p-6 shadow-sm">
                  <div className="mb-3 flex gap-1 text-orange-500">
                    {Array.from({ length: tst.rating || 5 }).map((_, i) => (
                      <Star key={i} size={15} className="fill-orange-500 text-orange-500" />
                    ))}
                  </div>
                  <p className="text-sm leading-7 text-azraq-700">"{ar ? tst.text_ar : tst.text_en}"</p>
                  <div className="mt-4 border-t border-azraq-50 pt-3 text-xs font-extrabold text-azraq-950">{tst.customer_name}</div>
                </div>
              ))}
            </div>
            {testimonials.length > 3 && (
              <div className="mt-6 flex justify-center gap-2">
                <button
                  onClick={() => setTIndex((tIndex - 1 + testimonials.length) % testimonials.length)}
                  className="rounded-lg border border-azraq-200 bg-white p-2 text-azraq-500 transition hover:border-orange-400 hover:text-orange-500"
                  aria-label="Previous"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  onClick={() => setTIndex((tIndex + 1) % testimonials.length)}
                  className="rounded-lg border border-azraq-200 bg-white p-2 text-azraq-500 transition hover:border-orange-400 hover:text-orange-500"
                  aria-label="Next"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===== Recently viewed ===== */}
      <RecentlyViewed />

      {/* ===== Contact CTA ===== */}
      <section className="bg-azraq-950 py-14">
        <div className="container-emp grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">{ar ? 'جاهزون لتجهيز أول طلب لكم' : 'Ready to prepare your first order'}</h2>
            <p className="mt-3 text-sm leading-7 text-azraq-300">
              {ar ? 'تواصل معنا مباشرة عبر واتساب أو أحد أرقامنا، وسيهتم فريق المبيعات بقائمتك من البداية حتى التوصيل.' : 'Reach us on WhatsApp or any of our lines — sales handles your list from start to delivery.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={whatsappLink(settings.whatsapp, waBulk)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-orange-600">
                <MessageCircle size={16} />
                {ar ? 'تواصل واتساب' : 'WhatsApp us'}
              </a>
              <Link to="/catalog" className="inline-flex items-center gap-2 rounded-xl border-2 border-azraq-700 px-6 py-3 text-sm font-extrabold text-azraq-200 transition hover:border-orange-400 hover:text-orange-400">
                {ar ? 'تصفح الكتالوج' : 'Browse catalog'}
              </Link>
            </div>
          </div>
          <div className="grid gap-4 rounded-2xl border border-azraq-800 bg-azraq-900/60 p-6 text-sm sm:grid-cols-2">
            <p className="flex items-start gap-2.5 text-azraq-200 sm:col-span-2">
              <MapPin size={17} className="mt-0.5 shrink-0 text-orange-400" />
              {ar ? settings.address_ar : settings.address_en || BRAND_ADDRESS_AR}
            </p>
            {BRAND_CONTACT_NUMBERS.map((n) => (
              <a key={n} href={`tel:${n}`} dir="ltr" className="flex items-center gap-2.5 text-azraq-200 transition hover:text-orange-400">
                <Phone size={15} className="shrink-0 text-orange-400" />
                {n}
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionRow({ title, action, actionLabel }: { title: string; action: string; actionLabel: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="h-8 w-1.5 rounded-full bg-orange-500" />
        <h2 className="text-xl font-black text-azraq-950 sm:text-2xl">{title}</h2>
      </div>
      <Link to={action} className="flex shrink-0 items-center gap-1 rounded-lg border border-azraq-200 px-3.5 py-2 text-xs font-extrabold text-azraq-600 transition hover:border-orange-400 hover:text-orange-500">
        {actionLabel}
        <ArrowLeft size={13} className="rtl:inline ltr:hidden" />
        <ArrowRight size={13} className="ltr:inline rtl:hidden" />
      </Link>
    </div>
  );
}
