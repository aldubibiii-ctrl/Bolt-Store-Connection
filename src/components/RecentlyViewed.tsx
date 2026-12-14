import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/contexts/AppContext';
import ProductCard from '@/components/ProductCard';
import { t } from '@/lib/i18n';
import type { Product } from '@/lib/types';

const KEY = 'embrator_recently_viewed';

export function trackRecentlyViewed(productId: string) {
  try {
    const raw = localStorage.getItem(KEY);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    const next = [productId, ...ids.filter((id) => id !== productId)].slice(0, 8);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export default function RecentlyViewed() {
  const { lang } = useApp();
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let ids: string[] = [];
    try {
      ids = JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
      ids = [];
    }
    if (ids.length === 0) return;
    supabase
      .from('products')
      .select('id, sku, slug, name_ar, name_en, desc_ar, desc_en, category_id, subcategory_id, price, compare_at_price, fixed_currency, fixed_price, stock, is_available, brand, manufacturer, compatible_models, specs, images, source_url, vehicle_make, vehicle_model, vehicle_year, status, is_sample, sales_count, created_at, updated_at')
      .in('id', ids)
      .eq('status', 'published')
      .then(({ data }) => {
        if (!data) return;
        const order = new Map(ids.map((id, i) => [id, i]));
        setProducts(
          data.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)).slice(0, 4)
        );
      });
  }, []);

  if (products.length === 0) return null;

  return (
    <section className="container-emp pb-4 pt-12">
      <h2 className="section-title mb-8">{lang === 'ar' ? 'شاهدته مؤخراً' : 'Recently Viewed'}</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}
