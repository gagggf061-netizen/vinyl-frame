import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { BLUE_VINYL_DISC_URL } from '../data/catalog';

interface HeroSectionProps {
  onScrollToProduct: () => void;
  onOpenCustomizer: () => void;
}

export function HeroSection({
  onScrollToProduct,
  onOpenCustomizer,
}: HeroSectionProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Subtle GPU-composited scroll parallax
  const discY = useTransform(scrollYProgress, [0, 1], [0, 56]);
  const discScale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const leftWordX = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const rightWordX = useTransform(scrollYProgress, [0, 1], [0, 34]);

  return (
    <section
      ref={heroRef}
      className="relative min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] flex flex-col justify-between overflow-x-clip"
    >
      {/* Clean Top Bar: Brand wordmark — nav links — 1 primary action */}
      <header className="relative z-30 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-5 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#"
          className="font-display text-lg sm:text-xl font-bold tracking-[0.04em] text-[#141413] whitespace-nowrap shrink-0"
        >
          VINYL FRAME
        </a>

        <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#4F4D47]">
          <a
            href="#product"
            className="hover:text-[#912822] transition-colors whitespace-nowrap shrink-0"
          >
            Жаазны төрлүүд
          </a>
          <a
            href="#how-it-works"
            className="hover:text-[#912822] transition-colors whitespace-nowrap shrink-0"
          >
            Хэрхэн ажилладаг
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCustomizer}
            className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#141413] px-4 py-2 text-xs font-medium text-[#F2EFE9] hover:bg-[#912822] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Жагсаалт үүсгэх
          </button>
          <button
            type="button"
            aria-label="Цэс нээх"
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/15 text-[#141413] cursor-pointer"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile slide-down nav */}
      {menuOpen && (
        <div className="md:hidden relative z-30 mx-4 mb-2 rounded-xl border border-[#141413]/10 bg-[#FAF8F4] p-4 shadow-sm flex flex-col gap-3">
          <a
            href="#product"
            onClick={() => setMenuOpen(false)}
            className="py-2 text-sm font-medium text-[#141413] border-b border-[#141413]/8"
          >
            Жаазны төрлүүд
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMenuOpen(false)}
            className="py-2 text-sm font-medium text-[#141413] border-b border-[#141413]/8"
          >
            Хэрхэн ажилладаг
          </a>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenCustomizer();
            }}
            className="mt-1 w-full rounded-full bg-[#912822] px-4 py-2.5 text-sm font-medium text-[#F2EFE9] cursor-pointer"
          >
            Жагсаалт үүсгэх
          </button>
        </div>
      )}

      {/* Center Editorial Composition — clean, zero song cards */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-14 sm:pb-20 flex flex-col items-center flex-1 justify-center">
        {/* Top-Center Spinning Vinyl Disc — ALWAYS 100% visible on phone */}
        <motion.div
          style={{ y: discY, scale: discScale }}
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-20 flex items-center justify-center mb-6 sm:mb-4 lg:-mb-10"
        >
          <div className="relative w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] lg:w-[400px] lg:h-[400px] xl:w-[430px] xl:h-[430px] rounded-full overflow-hidden">
            <div className="absolute inset-3 rounded-full shadow-[0_28px_60px_rgba(20,20,19,0.22)] pointer-events-none" />
            <img
              src={BLUE_VINYL_DISC_URL}
              alt="Цэнхэр шошготой хар винил пянз"
              className="w-full h-full object-cover rounded-full mix-blend-multiply scale-[1.06] animate-vinyl-slow select-none pointer-events-none"
            />
          </div>
        </motion.div>

        {/* Huge Red Typography Flanking Center Subtitle & Button */}
        <div className="relative z-20 w-full flex flex-col lg:grid lg:grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-5 lg:gap-6">
          {/* Mobile single row: VINYL · FRAME */}
          <div className="w-full flex lg:hidden items-center justify-center gap-3 sm:gap-5">
            <motion.h1
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="font-display font-bold uppercase text-[#912822] leading-[0.88] tracking-[-0.02em] text-[clamp(3rem,13.5vw,6rem)] whitespace-nowrap"
            >
              VINYL
            </motion.h1>
            <span className="h-2 w-2 rounded-full bg-[#912822]/40 shrink-0" aria-hidden="true" />
            <motion.span
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              aria-hidden="true"
              className="font-display font-bold uppercase text-[#912822] leading-[0.88] tracking-[-0.02em] text-[clamp(3rem,13.5vw,6rem)] whitespace-nowrap"
            >
              FRAME
            </motion.span>
          </div>

          {/* Desktop Left Word: VINYL */}
          <motion.h1
            style={{ x: leftWordX }}
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block justify-self-end font-display font-bold uppercase text-[#912822] leading-[0.85] tracking-[-0.02em] text-[clamp(5.4rem,9.2vw,9.25rem)] whitespace-nowrap"
          >
            VINYL
          </motion.h1>

          {/* Center Subtitle + Red Pill CTA scrolling to the product */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center max-w-[300px] sm:max-w-[340px] px-2 lg:pt-8"
          >
            <p className="text-[13px] sm:text-[15px] font-medium leading-[1.5] text-[#141413]/85 text-balance">
              NFC винил дууны жааз. Утсаа жижиг дискэнд хүргээд дуртай дуугаа шууд сонсоорой.
            </p>
            <button
              type="button"
              onClick={onScrollToProduct}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-[#912822] px-8 py-3 text-[13px] font-semibold tracking-[0.02em] text-[#F2EFE9] hover:bg-[#761E19] active:scale-[0.98] transition-all cursor-pointer shadow-[0_10px_24px_rgba(145,40,34,0.22)] whitespace-nowrap"
            >
              Жааз үзэх
            </button>
          </motion.div>

          {/* Desktop Right Word: FRAME */}
          <motion.span
            style={{ x: rightWordX }}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="hidden lg:block justify-self-start font-display font-bold uppercase text-[#912822] leading-[0.85] tracking-[-0.02em] text-[clamp(5.4rem,9.2vw,9.25rem)] whitespace-nowrap"
          >
            FRAME
          </motion.span>
        </div>
      </div>
    </section>
  );
}
