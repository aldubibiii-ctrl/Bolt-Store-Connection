import type { Currency, Product, SiteSettings, WatermarkSettings } from './types';
import {
  BRAND_ADDRESS_AR,
  BRAND_ADDRESS_EN,
  BRAND_CONTACT_NUMBERS,
  BRAND_LOGO_URL,
  BRAND_NAME_AR,
  BRAND_NAME_EN,
  BRAND_PRIMARY_WHATSAPP,
  BRAND_WHATSAPP_NUMBERS,
} from './brand';

export function formatPrice(amount: number, currency: Currency): string {
  void currency;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  }).format(amount);
}

export function convertPrice(
  product: Pick<Product, 'price' | 'fixed_currency' | 'fixed_price'>,
  currencies: Currency[],
  targetCode: string
): number | null {
  const base = currencies.find((c) => c.is_base);
  const target = currencies.find((c) => c.code === targetCode);
  if (!target) return null;
  if (product.fixed_price != null && product.fixed_currency) {
    const fixedCur = currencies.find((c) => c.code === product.fixed_currency);
    if (fixedCur) {
      if (!base) return product.fixed_price * (target.rate / fixedCur.rate);
      return (product.fixed_price / fixedCur.rate) * target.rate;
    }
  }
  if (product.price == null || !base) return null;
  return product.price * target.rate;
}

export function getProductImage(product: Pick<Product, 'images'>): string | null {
  return product.images && product.images.length > 0 ? product.images[0] : null;
}

export const FALLBACK_SETTINGS: SiteSettings = {
  site_name_ar: BRAND_NAME_AR,
  site_name_en: BRAND_NAME_EN,
  tagline_ar: 'موردك المتخصص لزينة السيارات بالجملة',
  tagline_en: 'Your specialist wholesale automotive supplier',
  phone: BRAND_CONTACT_NUMBERS[0],
  whatsapp: BRAND_PRIMARY_WHATSAPP,
  phones: BRAND_CONTACT_NUMBERS,
  whatsapp_numbers: BRAND_WHATSAPP_NUMBERS,
  address_ar: BRAND_ADDRESS_AR,
  address_en: BRAND_ADDRESS_EN,
  about_ar: 'الأزرق لزينة السيارات مورد متخصص يخدم محلات الزينة والتنجيد والحماية والموزعين في اليمن بتشكيلة واسعة وحلول شراء مصممة للكميات.',
  about_en: "AL'AZRAQ CAR ACCESSORIES is a specialist supplier for automotive accessory, upholstery, protection shops and distributors across Yemen, with a broad range built for wholesale purchasing.",
  hero_image: '',
  logo_url: BRAND_LOGO_URL,
  wholesale_price_visibility: 'approved',
  payment_cash_on_delivery: true,
  payment_bank_transfer: true,
  payment_bank_details: '',
  delivery_pickup: true,
  delivery_shipment: true,
};

export const FALLBACK_WATERMARK: WatermarkSettings = {
  enabled: true,
  opacity: 0.35,
  size_percent: 22,
  position: 'bottom-left',
};

export function buildOrderMessage(
  orderNumber: string,
  customerName: string,
  phone: string,
  address: string,
  deliveryMethod: string,
  paymentMethod: string,
  items: { name: string; qty: number; price: number }[],
  total: number,
  currencyName: string,
  lang: string
): string {
  const isAr = lang === 'ar';
  const lines: string[] = [];
  lines.push(isAr ? `*طلب جديد رقم ${orderNumber}*` : `*New Order ${orderNumber}*`);
  lines.push('———————');
  items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.name} × ${it.qty} = ${it.price * it.qty}`);
  });
  lines.push('———————');
  lines.push(isAr ? `*الإجمالي:* ${total} ${currencyName}` : `*Total:* ${total} ${currencyName}`);
  lines.push('');
  lines.push(isAr ? `*الاسم:* ${customerName}` : `*Name:* ${customerName}`);
  lines.push(isAr ? `*الهاتف:* ${phone}` : `*Phone:* ${phone}`);
  if (address) lines.push(isAr ? `*العنوان:* ${address}` : `*Address:* ${address}`);
  lines.push(isAr ? `*الاستلام:* ${deliveryMethod}` : `*Delivery:* ${deliveryMethod}`);
  lines.push(isAr ? `*الدفع:* ${paymentMethod}` : `*Payment:* ${paymentMethod}`);
  lines.push('');
  lines.push(isAr ? `— ${BRAND_NAME_AR}` : `— ${BRAND_NAME_EN}`);
  return lines.join('\n');
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
}
