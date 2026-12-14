export interface Category {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Subcategory {
  id: string;
  category_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProductSpec {
  ar: string;
  en: string;
}

export interface BulkTier {
  min_qty: number;
  unit_price: number;
}

export interface Product {
  id: string;
  sku: string | null;
  slug: string | null;
  name_ar: string;
  name_en: string;
  desc_ar: string | null;
  desc_en: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  price: number | null;
  compare_at_price: number | null;
  fixed_currency: string | null;
  fixed_price: number | null;
  stock: number;
  is_available: boolean;
  brand: string | null;
  manufacturer: string | null;
  compatible_models: string | null;
  specs: ProductSpec[];
  images: string[];
  source_url: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: string | null;
  status: 'draft' | 'published';
  is_sample: boolean;
  sales_count: number;
  created_at: string;
  updated_at: string;
  wholesale_price?: number | null;
  carton_price?: number | null;
  dozen_price?: number | null;
  bulk_price?: number | null;
  moq?: number | null;
  sale_unit?: string | null;
  bulk_tiers?: BulkTier[] | null;
}

export interface Currency {
  code: string;
  name_ar: string;
  name_en: string;
  symbol: string;
  rate: number;
  updated_at?: string;
  is_base: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface OrderItem {
  id?: string;
  order_id?: string;
  product_id: string | null;
  name_ar: string;
  name_en: string;
  unit_price: number;
  quantity: number;
  sku: string | null;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  address: string | null;
  currency_code: string;
  exchange_rate: number;
  delivery_method: string;
  payment_method: string;
  notes: string | null;
  subtotal: number;
  total: number;
  status: 'new' | 'confirmed' | 'processing' | 'completed' | 'cancelled';
  created_at: string;
  order_items?: OrderItem[];
}

export interface Testimonial {
  id: string;
  customer_name: string;
  text_ar: string;
  text_en: string;
  rating: number;
  is_active: boolean;
  sort_order: number;
}

export interface SiteSettings {
  site_name_ar: string;
  site_name_en: string;
  tagline_ar: string;
  tagline_en: string;
  phone: string;
  whatsapp: string;
  phones: string[];
  whatsapp_numbers: string[];
  address_ar: string;
  address_en: string;
  about_ar: string;
  about_en: string;
  hero_image: string;
  logo_url: string;
  wholesale_price_visibility?: 'public' | 'approved' | 'request';
  payment_cash_on_delivery: boolean;
  payment_bank_transfer: boolean;
  payment_bank_details: string;
  delivery_pickup: boolean;
  delivery_shipment: boolean;
}

export interface WatermarkSettings {
  enabled: boolean;
  opacity: number;
  size_percent: number;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
}

export interface HeroSlider {
  id: string;
  title_ar: string;
  title_en: string;
  subtitle_ar: string | null;
  subtitle_en: string | null;
  image_url: string;
  cta_label_ar: string;
  cta_label_en: string;
  link_url: string;
  sort_order: number;
  is_active: boolean;
}

export interface CartItem {
  productId: string;
  qty: number;
  price: number;
  name_ar: string;
  name_en: string;
  image: string | null;
  sku: string | null;
  unit?: string;
}

export type WholesaleVisibility = 'public' | 'approved' | 'request';

export const SALE_UNIT_AR: Record<string, string> = {
  piece: 'قطعة',
  carton: 'كرتون',
  dozen: 'دستة',
  bulk: 'كمية كبيرة',
};
