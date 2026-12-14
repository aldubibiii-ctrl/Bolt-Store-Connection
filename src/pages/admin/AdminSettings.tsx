import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import { useSettings } from '@/contexts/SettingsContext';
import { FALLBACK_WATERMARK, FALLBACK_SETTINGS } from '@/lib/utils';
import type { SiteSettings, WatermarkSettings } from '@/lib/types';
import { uploadProductImage } from '@/lib/imageWatermark';
import { Loader2, Upload } from 'lucide-react';
import { BRAND_LOGO_URL } from '@/lib/brand';

export default function AdminSettings() {
  const { lang } = useApp();
  const current = useSettings();
  const [site, setSite] = useState<SiteSettings>({ ...FALLBACK_SETTINGS, ...current });
  const [watermark, setWatermark] = useState<WatermarkSettings>(FALLBACK_WATERMARK);
  const [busy, setBusy] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.from('settings').select('*').in('key', ['site', 'watermark']).then(({ data }) => {
      if (!data) return;
      const s = data.find((d) => d.key === 'site');
      if (s?.value) setSite((prev) => ({ ...prev, ...s.value }));
      const w = data.find((d) => d.key === 'watermark');
      if (w?.value) setWatermark({ ...FALLBACK_WATERMARK, ...w.value });
    });
  }, []);

  const showMsg = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  const saveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('settings').upsert({ key: 'site', value: site });
    if (error) showMsg(lang === 'ar' ? 'خطأ في الحفظ' : 'Save failed');
    else showMsg(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    setBusy(false);
  };

  const saveWatermark = async (next: WatermarkSettings) => {
    setWatermark(next);
    const { error } = await supabase.from('settings').upsert({ key: 'watermark', value: next });
    if (error) showMsg(lang === 'ar' ? 'خطأ في الحفظ' : 'Save failed');
    else showMsg(lang === 'ar' ? 'تم حفظ إعدادات العلامة المائية' : 'Watermark settings saved');
  };

  const handleLogoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingLogo(true);
    try {
      const result = await uploadProductImage(files[0], { ...FALLBACK_WATERMARK, enabled: false }, BRAND_LOGO_URL);
      if (result) {
        const next = { ...site, logo_url: result.publicUrl };
        setSite(next);
        await supabase.from('settings').upsert({ key: 'site', value: next });
        showMsg(lang === 'ar' ? 'تم رفع الشعار' : 'Logo uploaded');
      }
    } catch {
      showMsg(lang === 'ar' ? 'فشل رفع الشعار' : 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const positions: { value: WatermarkSettings['position']; label: string }[] = [
    { value: 'top-left', label: lang === 'ar' ? 'أعلى يسار' : 'Top left' },
    { value: 'top-right', label: lang === 'ar' ? 'أعلى يمين' : 'Top right' },
    { value: 'bottom-left', label: lang === 'ar' ? 'أسفل يسار' : 'Bottom left' },
    { value: 'bottom-right', label: lang === 'ar' ? 'أسفل يمين' : 'Bottom right' },
    { value: 'center', label: lang === 'ar' ? 'المنتصف' : 'Center' },
  ];

  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold text-white">{lang === 'ar' ? 'الإعدادات' : 'Settings'}</h1>
      {msg && <p className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2.5 text-xs font-bold text-gold-300">{msg}</p>}

      <form onSubmit={saveSite} className="card-dark mb-6 p-6">
        <h2 className="mb-4 text-sm font-extrabold text-gold-400">{lang === 'ar' ? 'محتوى الموقع' : 'Site Content'}</h2>

        <div className="mb-6 flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-gold-500/40 bg-navy-900">
            {site.logo_url && <img src={site.logo_url} alt="logo" className="h-full w-full object-contain" />}
          </div>
          <label className="btn-dark cursor-pointer !py-2 !text-xs">
            {uploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {lang === 'ar' ? 'رفع شعار الأزرق الرسمي' : "Upload official AL'AZRAQ logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => handleLogoUpload(e.target.files)} />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-emp">{lang === 'ar' ? 'اسم الموقع (عربي)' : 'Site name (AR)'}</label>
            <input className="input-emp" value={site.site_name_ar} onChange={(e) => setSite({ ...site, site_name_ar: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'اسم الموقع (إنجليزي)' : 'Site name (EN)'}</label>
            <input className="input-emp" dir="ltr" value={site.site_name_en} onChange={(e) => setSite({ ...site, site_name_en: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'العبارة التسويقية (عربي)' : 'Tagline (AR)'}</label>
            <input className="input-emp" value={site.tagline_ar} onChange={(e) => setSite({ ...site, tagline_ar: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'العبارة التسويقية (إنجليزي)' : 'Tagline (EN)'}</label>
            <input className="input-emp" dir="ltr" value={site.tagline_en} onChange={(e) => setSite({ ...site, tagline_en: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'رقم الهاتف' : 'Phone'}</label>
            <input className="input-emp" dir="ltr" value={site.phone} onChange={(e) => setSite({ ...site, phone: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'رقم واتساب (بصيغة دولية بدون +)' : 'WhatsApp (international, no +)'}</label>
            <input className="input-emp" dir="ltr" value={site.whatsapp} onChange={(e) => setSite({ ...site, whatsapp: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'العنوان (عربي)' : 'Address (AR)'}</label>
            <input className="input-emp" value={site.address_ar} onChange={(e) => setSite({ ...site, address_ar: e.target.value })} />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'العنوان (إنجليزي)' : 'Address (EN)'}</label>
            <input className="input-emp" dir="ltr" value={site.address_en} onChange={(e) => setSite({ ...site, address_en: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-emp">{lang === 'ar' ? 'نبذة عنا (عربي)' : 'About (AR)'}</label>
            <textarea className="input-emp min-h-[80px]" value={site.about_ar} onChange={(e) => setSite({ ...site, about_ar: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-emp">{lang === 'ar' ? 'نبذة عنا (إنجليزي)' : 'About (EN)'}</label>
            <textarea className="input-emp min-h-[80px]" dir="ltr" value={site.about_en} onChange={(e) => setSite({ ...site, about_en: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-emp">{lang === 'ar' ? 'رابط صورة الواجهة الرئيسية' : 'Hero image URL'}</label>
            <input className="input-emp" dir="ltr" value={site.hero_image} onChange={(e) => setSite({ ...site, hero_image: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-emp">{lang === 'ar' ? 'تفاصيل التحويل البنكي' : 'Bank transfer details'}</label>
            <textarea className="input-emp min-h-[70px]" value={site.payment_bank_details} onChange={(e) => setSite({ ...site, payment_bank_details: e.target.value })} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
            <input type="checkbox" checked={site.payment_cash_on_delivery} onChange={(e) => setSite({ ...site, payment_cash_on_delivery: e.target.checked })} />
            {lang === 'ar' ? 'تفعيل الدفع عند الاستلام' : 'Enable cash on delivery'}
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
            <input type="checkbox" checked={site.payment_bank_transfer} onChange={(e) => setSite({ ...site, payment_bank_transfer: e.target.checked })} />
            {lang === 'ar' ? 'تفعيل التحويل البنكي' : 'Enable bank transfer'}
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
            <input type="checkbox" checked={site.delivery_pickup} onChange={(e) => setSite({ ...site, delivery_pickup: e.target.checked })} />
            {lang === 'ar' ? 'تفعيل الاستلام من المجمع' : 'Enable pickup'}
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
            <input type="checkbox" checked={site.delivery_shipment} onChange={(e) => setSite({ ...site, delivery_shipment: e.target.checked })} />
            {lang === 'ar' ? 'تفعيل الشحن' : 'Enable shipping'}
          </label>
        </div>

        <button type="submit" disabled={busy} className="btn-gold mt-6 !py-2 !text-xs">
          {busy && <Loader2 size={14} className="animate-spin" />}
          {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
        </button>
      </form>

      <div className="card-dark p-6">
        <h2 className="mb-4 text-sm font-extrabold text-gold-400">{lang === 'ar' ? 'إعدادات العلامة المائية' : 'Watermark Settings'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-bold text-silver-300">
            <input
              type="checkbox"
              checked={watermark.enabled}
              onChange={(e) => saveWatermark({ ...watermark, enabled: e.target.checked })}
            />
            {lang === 'ar' ? 'تشغيل العلامة المائية على الصور الجديدة' : 'Apply watermark to new uploads'}
          </label>
          <div>
            <label className="label-emp">{lang === 'ar' ? 'الموضع' : 'Position'}</label>
            <select
              className="input-emp !py-2 !text-xs"
              value={watermark.position}
              onChange={(e) => saveWatermark({ ...watermark, position: e.target.value as WatermarkSettings['position'] })}
            >
              {positions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? `الشفافية: ${Math.round(watermark.opacity * 100)}%` : `Opacity: ${Math.round(watermark.opacity * 100)}%`}</label>
            <input
              type="range" min="0.1" max="1" step="0.05"
              value={watermark.opacity}
              onChange={(e) => setWatermark({ ...watermark, opacity: Number(e.target.value) })}
              onMouseUp={() => saveWatermark(watermark)}
              onTouchEnd={() => saveWatermark(watermark)}
              className="w-full accent-gold-500"
            />
          </div>
          <div>
            <label className="label-emp">{lang === 'ar' ? `حجم الشعار: ${watermark.size_percent}%` : `Logo size: ${watermark.size_percent}%`}</label>
            <input
              type="range" min="8" max="45" step="1"
              value={watermark.size_percent}
              onChange={(e) => setWatermark({ ...watermark, size_percent: Number(e.target.value) })}
              onMouseUp={() => saveWatermark(watermark)}
              onTouchEnd={() => saveWatermark(watermark)}
              className="w-full accent-gold-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}