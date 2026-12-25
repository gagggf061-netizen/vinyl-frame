import { useRef, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { BLUE_VINYL_DISC_URL } from '../data/catalog';

interface HeroSectionProps {
  onScrollToProduct: () => void;
  onOpenCustomizer: () => void;
  isSitePlaying: boolean;
}

const FLOATING_DISCS = [
  {
    id: 'f1',
    className: 'top-[14%] left-[4%] sm:left-[7%] w-11 h-11 sm:w-14 sm:h-14 opacity-80',
    labelBg: '#2467B5',
    anim: 'animate-float-gentle',
    delay: '0s',
  },
  {
    id: 'f2',
    className: 'top-[22%] right-[5%] sm:right-[9%] w-10 h-10 sm:w-16 sm:h-16 opacity-75',
    labelBg: '#912822',
    anim: 'animate-float-drift',
    delay: '1.4s',
  },
  {
    id: 'f3',
    className: 'bottom-[24%] left-[6%] sm:left-[12%] w-8 h-8 sm:w-12 sm:h-12 opacity-65',
    labelBg: '#C99B63',
    anim: 'animate-float-drift',
    delay: '0.8s',
  },
  {
    id: 'f4',
    className: 'bottom-[22%] right-[6%] sm:right-[11%] w-9 h-9 sm:w-11 sm:h-11 opacity-70',
    labelBg: '#4C7AB8',
    anim: 'animate-float-gentle',
    delay: '2.1s',
  },
];

const MARQUEE_ITEMS = [
  '6 · 9 · 12 · 16 дисктэй жааз',
  'Эргэдэг дулаан арын гэрэл',
  'NFC хүрэлтээр дуу шууд тоглоно',
  'Дурын дуу · өөрийн зураг',
  'Бэлгийн тансаг шийдэл',
];

function AnimatedDisplayWord({
  word,
  delayStart = 0,
  className = '',
}: {
  word: string;
  delayStart?: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex ${className}`}>
      {word.split('').map((ch, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 26, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: 0.62,
            delay: delayStart + idx * 0.055,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="inline-block will-change-transform"
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

export function HeroSection({
  onScrollToProduct,
  onOpenCustomizer,
  isSitePlaying,
}: HeroSectionProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const discY = useTransform(scrollYProgress, [0, 1], [0, 56]);
  const discScale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const leftWordX = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const rightWordX = useTransform(scrollYProgress, [0, 1], [0, 34]);

  return (
    <section
      ref={heroRef}
      className="relative min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] flex flex-col justify-between overflow-x-clip overflow-y-clip"
    >
      {/* Floating small vinyl discs gently drifting in background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        {FLOATING_DISCS.map((d) => (
          <div
            key={d.id}
            style={{ animationDelay: d.delay }}
            className={`absolute rounded-full shadow-[0_10px_24px_rgba(20,20,19,0.16)] flex items-center justify-center ${d.className} ${d.anim}`}
          >
            <div
              className="w-full h-full rounded-full flex items-center justify-center"
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #141416 0px, #141416 2px, #29292D 3px, #161618 4px)',
              }}
            >
              <span
                className="w-[42%] h-[42%] rounded-full flex items-center justify-center border border-black/30"
                style={{ backgroundColor: d.labelBg }}
              >
                <span className="w-[24%] h-[24%] rounded-full bg-[#F2EFE9]/90" />
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Clean Top Bar: 3-zone contract */}
      <header className="relative z-30 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-5 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#"
          className="font-display text-lg sm:text-xl font-bold tracking-[0.04em] text-[#141413] whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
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
            href="#details"
            className="hover:text-[#912822] transition-colors whitespace-nowrap shrink-0"
          >
            Онцлог
          </a>
          <a
            href="#how-it-works"
            className="hover:text-[#912822] transition-colors whitespace-nowrap shrink-0"
          >
            Хэрхэн ажилладаг
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            onClick={onOpenCustomizer}
            whileHover={{ y: -1, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#141413] px-5 py-2 text-xs font-medium text-[#F2EFE9] hover:bg-[#912822] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Жагсаалт үүсгэх
          </motion.button>
          <button
            type="button"
            aria-label="Цэс нээх"
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/15 text-[#141413] cursor-pointer active:scale-95 transition-transform"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile slide-down nav with smooth transition */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden relative z-30 mx-4 mb-2 rounded-2xl border border-[#141413]/10 bg-[#FAF8F4]/96 backdrop-blur-md p-4 shadow-md flex flex-col gap-3"
          >
            <a
              href="#product"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-medium text-[#141413] border-b border-[#141413]/8"
            >
              Жаазны төрлүүд
            </a>
            <a
              href="#details"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-medium text-[#141413] border-b border-[#141413]/8"
            >
              Онцлог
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
              className="mt-1 w-full rounded-full bg-[#912822] px-4 py-2.5 text-sm font-medium text-[#F2EFE9] cursor-pointer active:scale-[0.98] transition-transform"
            >
              Жагсаалт үүсгэх
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Editorial Composition */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-10 sm:pb-14 flex flex-col items-center flex-1 justify-center">
        {/* Top-Center Spinning Vinyl Disc with pulsing warm backlight when playing */}
        <motion.div
          style={{ y: discY, scale: discScale }}
          initial={{ opacity: 0, scale: 0.84 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-20 flex items-center justify-center mb-6 sm:mb-4 lg:-mb-10"
        >
          {/* Ambient warm glow halo behind the big spinning disc */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-6 sm:-inset-10 rounded-full transition-opacity duration-700 ${
              isSitePlaying ? 'opacity-100 animate-backlight-pulse' : 'opacity-25'
            }`}
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(255,190,92,0.72) 0%, rgba(255,146,56,0.3) 44%, rgba(255,146,56,0) 72%)',
            }}
          />

          <div className="relative w-[228px] h-[228px] sm:w-[310px] sm:h-[310px] lg:w-[390px] lg:h-[390px] xl:w-[420px] xl:h-[420px] rounded-full overflow-hidden">
            <div className="absolute inset-3 rounded-full shadow-[0_28px_60px_rgba(20,20,19,0.22)] pointer-events-none" />
            <img
              src={BLUE_VINYL_DISC_URL}
              alt="Цэнхэр шошготой хар винил пянз"
              className={`w-full h-full object-cover rounded-full mix-blend-multiply scale-[1.06] select-none pointer-events-none will-change-transform ${
                isSitePlaying ? 'animate-vinyl-active' : 'animate-vinyl-slow'
              }`}
            />
          </div>
        </motion.div>

        {/* Huge Red Typography Flanking Center Subtitle & Button */}
        <div className="relative z-20 w-full flex flex-col lg:grid lg:grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-5 lg:gap-6">
          {/* Mobile single row: VINYL · FRAME */}
          <div className="w-full flex lg:hidden items-center justify-center gap-2.5 sm:gap-5">
            <h1 className="font-display font-bold uppercase text-[#912822] leading-[0.88] tracking-[-0.02em] text-[clamp(2.75rem,13vw,5.6rem)] whitespace-nowrap">
              <AnimatedDisplayWord word="VINYL" delayStart={0.08} />
            </h1>
            <motion.span
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.35 }}
              className="h-2 w-2 rounded-full bg-[#912822]/40 shrink-0"
              aria-hidden="true"
            />
            <span
              aria-hidden="true"
              className="font-display font-bold uppercase text-[#912822] leading-[0.88] tracking-[-0.02em] text-[clamp(2.75rem,13vw,5.6rem)] whitespace-nowrap"
            >
              <AnimatedDisplayWord word="FRAME" delayStart={0.28} />
            </span>
          </div>

          {/* Desktop Left Word: VINYL */}
          <motion.h1
            style={{ x: leftWordX }}
            className="hidden lg:block justify-self-end font-display font-bold uppercase text-[#912822] leading-[0.85] tracking-[-0.02em] text-[clamp(5.2rem,9vw,9.1rem)] whitespace-nowrap"
          >
            <AnimatedDisplayWord word="VINYL" delayStart={0.08} />
          </motion.h1>

          {/* Center Subtitle + Red Shimmer Pill CTA scrolling to product */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center max-w-[310px] sm:max-w-[350px] px-2 lg:pt-8"
          >
            <p className="text-[13px] sm:text-[15px] font-medium leading-[1.55] text-[#141413]/85 text-balance">
              NFC винил дууны жааз. Утсаа жижиг дискэнд хүргээд дуртай дуугаа шууд сонсоорой.
            </p>
            <motion.button
              type="button"
              onClick={onScrollToProduct}
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="animate-shimmer mt-5 inline-flex items-center justify-center rounded-full bg-[#912822] px-8 py-3 text-[13px] font-semibold tracking-[0.02em] text-[#F2EFE9] hover:bg-[#761E19] transition-colors cursor-pointer shadow-[0_12px_28px_rgba(145,40,34,0.26)] whitespace-nowrap"
            >
              Жааз үзэх
            </motion.button>
          </motion.div>

          {/* Desktop Right Word: FRAME */}
          <motion.span
            style={{ x: rightWordX }}
            aria-hidden="true"
            className="hidden lg:block justify-self-start font-display font-bold uppercase text-[#912822] leading-[0.85] tracking-[-0.02em] text-[clamp(5.2rem,9vw,9.1rem)] whitespace-nowrap"
          >
            <AnimatedDisplayWord word="FRAME" delayStart={0.28} />
          </motion.span>
        </div>
      </div>

      {/* Tasteful subtle horizontal marquee strip */}
      <div className="relative z-10 w-full border-t border-b border-[#141413]/10 bg-[#ECE7DE]/75 py-2.5 overflow-hidden marquee-track select-none">
        <div className="flex w-max animate-marquee-left">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="flex items-center gap-6 px-6 text-xs sm:text-[13px] font-medium text-[#4F4D47] whitespace-nowrap"
            >
              <span>{item}</span>
              <span aria-hidden="true" className="text-[#912822]">·</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
