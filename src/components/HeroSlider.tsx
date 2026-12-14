import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { HeroSlider } from '@/lib/types';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
const HeroShaderBackdrop = lazy(() => import('@/components/HeroShaderBackdrop'));

export default function HeroSlider() {
  const { lang } = useApp();
  const [slides, setSlides] = useState<HeroSlider[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    supabase
      .from('hero_sliders')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => setSlides(data || []));
  }, []);

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % Math.max(1, slides.length));
  }, [slides.length]);
  const prev = useCallback(() => {
    setIndex((i) => (i - 1 + slides.length) % Math.max(1, slides.length));
  }, [slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(next, 5500);
    return () => clearInterval(timer);
  }, [paused, slides.length, next]);

  if (slides.length === 0) {
    return (
      <div className="relative w-full">
        <div className="relative h-[72vh] min-h-[440px] w-full sm:h-[520px] lg:h-[620px]">
          <Suspense fallback={null}><HeroShaderBackdrop /></Suspense>
        </div>
      </div>
    );
  }

  const slide = slides[index % slides.length];
  const title = lang === 'ar' ? slide.title_ar : slide.title_en;
  const subtitle = lang === 'ar' ? slide.subtitle_ar : slide.subtitle_en;
  const cta = lang === 'ar' ? slide.cta_label_ar : slide.cta_label_en;

  return (
    <section className="relative overflow-hidden">
      <div className="relative h-[72vh] min-h-[440px] w-full sm:h-[520px] lg:h-[620px]">
        {slides.map((s, i) => (
          <img
            key={s.id}
            src={s.image_url}
            alt={lang === 'ar' ? s.title_ar : s.title_en}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              i === index % slides.length ? 'opacity-100' : 'opacity-0'
            }`}
            loading={i === 0 ? 'eager' : 'lazy'}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/65 to-navy-950/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/75 via-transparent to-navy-950/35" />

        <div className="absolute inset-0 flex items-center">
          <div className="container-emp">
            <div key={slide.id} className="max-w-xl text-right animate-[fadeInUp_0.7s_ease-out]">
              <p className="text-shadow-navy mb-4 text-[10px] font-semibold tracking-[0.2em] text-gold-300 sm:text-xs">AL'AZRAQ CAR ACCESSORIES / {String((index % slides.length) + 1).padStart(2, '0')}</p>
              <h1 className="text-shadow-navy mb-3 text-3xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
                {title}
              </h1>
              {subtitle && <p className="text-shadow-navy mb-7 max-w-md text-xs leading-7 text-silver-200 sm:text-base">{subtitle}</p>}
              <Link to={slide.link_url} className="btn-gold !rounded-md !px-7 !py-3 !text-sm !shadow-navy-950/70">
                {cta}
              </Link>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="absolute bottom-5 left-5 flex items-center gap-2">
          <button
            onClick={() => setPaused(!paused)}
            className="rounded-full border border-white/20 bg-navy-950/50 p-2 text-white backdrop-blur transition hover:border-gold-400/60"
            aria-label={paused ? 'Play' : 'Pause'}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button onClick={prev} className="rounded-full border border-white/20 bg-navy-950/50 p-2 text-white backdrop-blur transition hover:border-gold-400/60" aria-label="Previous">
            <ChevronLeft size={16} />
          </button>
          <button onClick={next} className="rounded-full border border-white/20 bg-navy-950/50 p-2 text-white backdrop-blur transition hover:border-gold-400/60" aria-label="Next">
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Dots */}
        <div className="absolute bottom-6 inset-x-0 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index % slides.length ? 'w-8 bg-gold-400' : 'w-2.5 bg-white/40 hover:bg-white/60'
              }`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
