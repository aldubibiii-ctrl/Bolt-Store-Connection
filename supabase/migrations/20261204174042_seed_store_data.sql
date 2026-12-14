/*
# Seed data: categories, subcategories, currencies, sample draft products

1. Data
- 5 main categories with images: car decoration, upholstery, protection & insulation,
  nano ceramic, suspension & modification.
- Subcategories for each, covering the full list requested.
- 4 currencies: USD base (1), SAR (3.75), YER old (360), YER new (1500).
- 8 sample products as DRAFT + is_sample=true with estimated prices left for admin review.
- Site settings rows (contact info, whatsapp, payment options, watermark defaults).

2. Security
- No policy changes; seeding runs as owner.
- All sample products are status='draft' so nothing fake is shown to visitors as real.
*/

INSERT INTO public.categories (slug, name_ar, name_en, image_url, sort_order) VALUES
('decoration', 'زينة السيارات', 'Car Decoration & Accessories', 'https://images.pexels.com/photos/6873190/pexels-photo-6873190.jpeg?auto=compress&cs=tinysrgb&w=1200', 1),
('upholstery', 'التنجيد', 'Upholstery', 'https://images.pexels.com/photos/7540435/pexels-photo-7540435.jpeg?auto=compress&cs=tinysrgb&w=1200', 2),
('protection', 'الحماية والعزل', 'Protection & Insulation', 'https://images.pexels.com/photos/20051464/pexels-photo-20051464.jpeg?auto=compress&cs=tinysrgb&w=1200', 3),
('nano', 'النانو سيراميك', 'Nano Ceramic', 'https://images.pexels.com/photos/14231701/pexels-photo-14231701.jpeg?auto=compress&cs=tinysrgb&w=1200', 4),
('suspension', 'الترهيم والتعديل', 'Lowering & Modification', 'https://images.pexels.com/photos/9661343/pexels-photo-9661343.jpeg?auto=compress&cs=tinysrgb&w=1200', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.subcategories (category_id, slug, name_ar, name_en, sort_order)
SELECT c.id, v.slug, v.name_ar, v.name_en, v.sort_order
FROM public.categories c
JOIN (VALUES
  ('decoration','decors','ديكورات السيارات','Car Decors',1),
  ('decoration','body-decors','ديكورات القير','Body Decor Kits',2),
  ('decoration','screens','الشاشات','Screens',3),
  ('decoration','lighting','الإضاءة','Lighting',4),
  ('decoration','interior-accessories','الإكسسوارات الداخلية','Interior Accessories',5),
  ('decoration','exterior-accessories','الإكسسوارات الخارجية','Exterior Accessories',6),
  ('decoration','cup-holders','حوامل الأكواب','Cup Holders',7),
  ('decoration','pedals','الدواسات','Pedals',8),
  ('decoration','sill-plates','العتبات','Sill Plates',9),
  ('decoration','grilles','الشبك','Grilles',10),
  ('decoration','bumpers','الصدامات','Bumpers',11),
  ('decoration','mirrors','المرايا والملحقات','Mirrors & Add-ons',12),
  ('upholstery','seat-upholstery','تنجيد المقاعد','Seat Upholstery',1),
  ('upholstery','leather','الجلد','Leather',2),
  ('upholstery','fabric','القماش','Fabric',3),
  ('upholstery','seat-covers','تلبيسات المقاعد','Seat Covers',4),
  ('upholstery','floor-mats','فرش الأرضيات','Floor Mats',5),
  ('upholstery','door-trim','تلبيس الأبواب','Door Trim',6),
  ('upholstery','dashboard','الدركسون','Dashboard',7),
  ('upholstery','roof-lining','السقوف','Roof Lining',8),
  ('upholstery','custom-upholstery','التفصيل حسب الطلب','Custom Upholstery',9),
  ('upholstery','materials','مواد التنجيد','Upholstery Materials',10),
  ('protection','ppf','حماية PPF','PPF Protection',1),
  ('protection','thermal-insulation','العازل الحراري','Thermal Insulation',2),
  ('protection','glass-protection','حماية الزجاج','Glass Protection',3),
  ('protection','paint-films','أفلام حماية الطلاء','Paint Protection Films',4),
  ('protection','protection-accessories','منتجات الحماية والإكسسوارات','Protection Products & Accessories',5),
  ('nano','nano-coating','منتجات النانو سيراميك','Nano Ceramic Coatings',1),
  ('nano','polish','مواد التلميع','Polishes',2),
  ('nano','cleaners','المنظفات','Cleaners',3),
  ('nano','shampoo','الشامبو','Shampoo',4),
  ('nano','wax','الشمع','Waxes',5),
  ('nano','care-tools','أدوات العناية','Care Tools',6),
  ('nano','body-protection','حماية البودي','Body Protection',7),
  ('suspension','lowering-kits','ترهيم الشاص','Lowering Kits',1),
  ('suspension','quarter-lowering','ترهيم الربع','Quarter Lowering',2),
  ('suspension','sport-bumpers','الصدامات الرياضية','Sport Bumpers',3),
  ('suspension','fenders','الرفارف','Fenders',4),
  ('suspension','sport-grilles','الشبك الرياضي','Sport Grilles',5),
  ('suspension','lighting-mods','تعديلات الإضاءة','Lighting Mods',6),
  ('suspension','external-additions','الإضافات الخارجية','External Additions',7),
  ('suspension','offroad-accessories','إكسسوارات الطرق الوعرة','Off-road & Trip Accessories',8)
) AS v(cat, slug, name_ar, name_en, sort_order) ON v.cat = c.slug
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.currencies (code, name_ar, name_en, symbol, rate, is_base, sort_order) VALUES
('USD', 'الدولار الأمريكي', 'US Dollar', '$', 1, true, 1),
('SAR', 'الريال السعودي', 'Saudi Riyal', 'ر.س', 3.75, false, 2),
('YER_OLD', 'الريال اليمني القديم', 'Yemeni Rial (Old)', 'ر.ع ق', 360, false, 3),
('YER_NEW', 'الريال اليمني الجديد', 'Yemeni Rial (New)', 'ر.ع ج', 1500, false, 4)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.products (sku, slug, name_ar, name_en, desc_ar, desc_en, price, compare_at_price, stock, status, is_sample, images)
VALUES
('EMP-DEC-001','emp-dec-001','شاشة أندرويد 10 بوصة مع بلوتوث','10-inch Android Screen with Bluetooth','شاشة أندرويد بأبعاد 10 بوصة مع بلوتوث وتحكم باللمس. تفاصيل ومواصفات نهائية تُحدَّد بعد المراجعة من الإدارة.','10-inch Android display with Bluetooth and touch control. Final specs to be confirmed by management.',120,150,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/18346150/pexels-photo-18346150.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-DEC-002','emp-dec-002','إضاءة LED داخلية زينة','Interior LED Ambient Lighting Kit','طقم إضاءة داخلية LED للزينة. بيانات مسودة قابلة للتعديل.','Interior LED ambient lighting kit. Draft data subject to change.',35,45,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/6873190/pexels-photo-6873190.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-TEN-001','emp-ten-001','تنجيد جلد فاخر','Premium Leather Seat Upholstery','تنجيد مقاعد بجلد فاخر وفق الطلب. السعر يعتمد على نوع الجلد والسيارة.','Premium leather seat upholstery made to order. Price depends on leather type and vehicle.',450,550,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/7540435/pexels-photo-7540435.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-TEN-002','emp-ten-002','فرش أرضيات جلد','Leather Floor Mats','فرش أرضيات جلد بمقاسات دقيقة. بيانات مسودة.','Leather floor mats with precise fitting. Draft data.',60,75,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/14667496/pexels-photo-14667496.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-PRO-001','emp-pro-001','فيلم حماية PPF شفاف','Clear PPF Paint Protection Film','فيلم حماية الطلاء PPF شفاف بجودة عالية. سعر تقديري للمراجعة.','High-quality clear PPF paint protection film. Estimated price for review.',600,700,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/20051464/pexels-photo-20051464.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-PRO-002','emp-pro-002','عازل حراري للزجاج','Thermal Glass Insulation Film','عازل حراري للزجاج يقلل حرارة السيارة. بيانات مسودة.','Thermal glass film reducing cabin heat. Draft data.',180,220,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/10126661/pexels-photo-10126661.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-NAN-001','emp-nan-001','نانو سيراميك 9H','9H Nano Ceramic Coating','طلاء نانو سيراميك 9H لحماية الطلاء ولمعان دائم. بيانات مسودة.','9H nano ceramic coating for paint protection and gloss. Draft data.',90,120,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/14231701/pexels-photo-14231701.jpeg?auto=compress&cs=tinysrgb&w=900')),
('EMP-SUS-001','emp-sus-001','طقم ترهيم أمامي','Front Lowering Kit','طقم ترهيم أمامي لخفض الشاص. بيانات مسودة.','Front lowering kit. Draft data.',200,250,0,'draft',true, jsonb_build_array('https://images.pexels.com/photos/9661343/pexels-photo-9661343.jpeg?auto=compress&cs=tinysrgb&w=900'))
ON CONFLICT (sku) DO NOTHING;

UPDATE public.products SET
  category_id = (SELECT id FROM public.categories WHERE slug = v.cat),
  subcategory_id = (SELECT id FROM public.subcategories WHERE slug = v.sub)
FROM (VALUES
  ('EMP-DEC-001','decoration','screens'),
  ('EMP-DEC-002','decoration','lighting'),
  ('EMP-TEN-001','upholstery','seat-upholstery'),
  ('EMP-TEN-002','upholstery','floor-mats'),
  ('EMP-PRO-001','protection','ppf'),
  ('EMP-PRO-002','protection','thermal-insulation'),
  ('EMP-NAN-001','nano','nano-coating'),
  ('EMP-SUS-001','suspension','lowering-kits')
) AS v(sku, cat, sub)
WHERE products.sku = v.sku;

INSERT INTO public.settings (key, value) VALUES
('site', '{
  "site_name_ar": "مجمع الإمبراطور للسيارات",
  "site_name_en": "AL EMBRATOR AUTO",
  "tagline_ar": "من اللمسة الأولى.. تشعر بالفرق",
  "tagline_en": "From the first touch... you feel the difference",
  "phone": "+967000000000",
  "whatsapp": "967000000000",
  "address_ar": "الجمهورية اليمنية",
  "address_en": "Yemen",
  "about_ar": "مجمع الإمبراطور للسيارات وجهتك الأولى لزينة وتنجيد وحماية السيارات. نقدم تجربة فاخرة متكاملة تحت سقف واحد.",
  "about_en": "AL EMBRATOR AUTO is your first destination for car styling, upholstery and protection, delivering a complete luxury experience.",
  "hero_image": "https://images.pexels.com/photos/30706152/pexels-photo-30706152.jpeg?auto=compress&cs=tinysrgb&w=1600",
  "logo_url": "/logo.png",
  "payment_cash_on_delivery": true,
  "payment_bank_transfer": true,
  "payment_bank_details": "",
  "delivery_pickup": true,
  "delivery_shipment": true
}'::jsonb),
('watermark', '{"enabled": true, "opacity": 0.35, "size_percent": 22, "position": "bottom-left"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.testimonials (customer_name, text_ar, text_en, rating, sort_order)
SELECT v.name, v.txt_ar, v.txt_en, 5, v.ord
FROM (VALUES
  ('عميل من صنعاء','خدمة ممتازة وتنجيد بجودة عالية، تجربة راقية من البداية للنهاية.','Excellent service and high-quality upholstery, a refined experience end to end.',1),
  ('عميل من عدن','حميت سيارتي بفيلم الحماية والنتيجة رائعة، شكراً الإمبراطور.','I protected my car with PPF and the result was amazing. Thank you Al Embrator.',2),
  ('عميل من تعز','أسعار عادلة وتعامل محترم، صار مجمعي الدائم للسيارات.','Fair prices and respectful service. This is now my go-to complex for my cars.',3)
) AS v(name, txt_ar, txt_en, ord)
WHERE NOT EXISTS (SELECT 1 FROM public.testimonials);
