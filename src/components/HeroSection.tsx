import { useRef, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { ArrowRight, Disc3, Menu, Music, X } from 'lucide-react';
import { BLUE_VINYL_DISC_URL, FRAME_PRODUCTS } from '../data/catalog';
import { calculateFramePrice, formatMntPrice, FrameMaterialId, FrameVersionId } from '../data/frameVersions';

interface HeroSectionProps {
  onScrollToProduct: () => void;
  onOpenCustomizer: () => void;
  isSitePlaying: boolean;
  onSelectFrame?: (frameId: string) => void;
  selectedVersion?: FrameVersionId;
  selectedMaterial?: FrameMaterialId;
}

interface OrbitCardItem {
  id: string;
  angleDeg: number;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  frameId?: string;
  action: 'frame' | 'songs';
}

const ORBIT_CARDS: OrbitCardItem[] = [
  {
    id: 'orb-6',
    angleDeg: 0,
    title: '6 дисктэй жааз',
    subtitle: '2 × 3 байрлал',
    description: 'Зүүн талдаа цэнхэр шошготой гол винил, баруун талдаа 6 жижиг NFC дисктэй сонгодог хэвтээ жааз.',
    imageUrl: FRAME_PRODUCTS[0].imageUrl,
    frameId: FRAME_PRODUCTS[0].id,
    action: 'frame',
  },
  {
    id: 'orb-nfc',
    angleDeg: 60,
    title: 'NFC хүрэлт',
    subtitle: 'Нэг хүрэлтээр дуу',
    description: 'Утсаа жижиг дискэнд ойртуулахад л оноосон дуу тань шууд нээгдэж тоглоно.',
    imageUrl: '/src/assets/images/nfc_phone_tap_1798180990262.jpg',
    action: 'songs',
  },
  {
    id: 'orb-9',
    angleDeg: 120,
    title: '9 дисктэй жааз',
    subtitle: '3 × 3 байрлал',
    description: 'Bluetooth болон цэнэглэдэг гэрэлтэй хувилбараар гарах хамгийн тэнцвэртэй загвар.',
    imageUrl: FRAME_PRODUCTS[1].imageUrl,
    frameId: FRAME_PRODUCTS[1].id,
    action: 'frame',
  },
  {
    id: 'orb-light',
    angleDeg: 180,
    title: 'Дулаан гэрэл',
    subtitle: 'Арын гэрэлтүүлэг',
    description: 'Том винил пянз эргэлдэж, дулаан арын гэрэл өрөөнд тав тухтай уур амьсгал бүрдүүлнэ.',
    imageUrl: '/src/assets/images/backlight_dark_room_1798180987357.jpg',
    action: 'frame',
  },
  {
    id: 'orb-12',
    angleDeg: 240,
    title: '12 дисктэй жааз',
    subtitle: '3 × 4 байрлал',
    description: 'Дуртай цомог, дурсамжийн 12 дуугаа нэг дор хадгалж утсаараа сонсох том жааз.',
    imageUrl: FRAME_PRODUCTS[2].imageUrl,
    frameId: FRAME_PRODUCTS[2].id,
    action: 'frame',
  },
  {
    id: 'orb-16',
    angleDeg: 300,
    title: '16 дисктэй жааз',
    subtitle: 'Том цуглуулга',
    description: 'Хамгийн багтаамжтай 16 NFC дисктэй загвар — бэлэг болон цуглуулгын төгс сонголт.',
    imageUrl: FRAME_PRODUCTS[3].imageUrl,
    frameId: FRAME_PRODUCTS[3].id,
    action: 'frame',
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
          initial={{ opacity: 0, y: 20, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: 0.56,
            delay: delayStart + idx * 0.045,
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
  onSelectFrame,
  selectedVersion = 'standard',
  selectedMaterial = 'vinyl',
}: HeroSectionProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCard, setActiveCard] = useState<OrbitCardItem | null>(null);
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const stageY = useTransform(scrollYProgress, [0, 1], [0, 42]);
  const stageScale = useTransform(scrollYProgress, [0, 1], [1, 0.92]);

  const activeFramePrice = activeCard?.frameId
    ? (() => {
        const fp = FRAME_PRODUCTS.find((f) => f.id === activeCard.frameId);
        if (!fp) return null;
        return formatMntPrice(
          calculateFramePrice(fp.discCount, selectedVersion, selectedMaterial).totalPrice
        );
      })()
    : null;

  return (
    <section
      ref={heroRef}
      className="relative min-h-[100svh] w-full text-[#0F1E3A] flex flex-col justify-between overflow-x-clip overflow-y-clip"
    >
      {/* Animated Sky Beam Sweep */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        <div
          className="animate-sky-beam absolute -top-1/2 left-0 w-[34%] h-[200%]"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)',
          }}
        />
      </div>

      {/* Top Glass Header */}
      <header className="relative z-30 w-full max-w-[1320px] mx-auto px-4 sm:px-8 pt-4 sm:pt-5 flex items-center justify-between gap-4">
        <a
          href="#"
          className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 font-display text-base sm:text-lg font-bold tracking-[0.04em] text-[#0F1E3A] whitespace-nowrap shrink-0 hover:scale-[1.02] transition-transform"
        >
          <span className="h-6 w-6 rounded-full bg-gradient-to-br from-[#2563EB] to-[#38BDF8] text-white flex items-center justify-center shrink-0">
            <Disc3 className="h-3.5 w-3.5" />
          </span>
          <span>VINYL FRAME</span>
        </a>

        <nav className="hidden md:flex items-center gap-1 glass-pill rounded-full px-2 py-1.5 text-[13px] font-semibold text-[#334B72]">
          <a
            href="#product"
            className="px-4 py-1.5 rounded-full hover:bg-white/80 hover:text-[#2563EB] transition-colors whitespace-nowrap"
          >
            Жаазны төрлүүд
          </a>
          <a
            href="#details"
            className="px-4 py-1.5 rounded-full hover:bg-white/80 hover:text-[#2563EB] transition-colors whitespace-nowrap"
          >
            Онцлог
          </a>
          <a
            href="#how-it-works"
            className="px-4 py-1.5 rounded-full hover:bg-white/80 hover:text-[#2563EB] transition-colors whitespace-nowrap"
          >
            Хэрхэн ажилладаг
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            onClick={onOpenCustomizer}
            whileHover={{ y: -1, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_22px_rgba(37,99,235,0.3)]"
          >
            <Music className="h-3.5 w-3.5" />
            <span>Дуу сонгох</span>
          </motion.button>
          <button
            type="button"
            aria-label="Цэс нээх"
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full text-[#0F1E3A] cursor-pointer active:scale-95 transition-transform"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-down Glass Nav */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden relative z-30 mx-4 mt-2 glass-card-strong rounded-3xl p-4 flex flex-col gap-2"
          >
            <a
              href="#product"
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2.5 rounded-2xl text-sm font-semibold text-[#0F1E3A] hover:bg-white/70"
            >
              Жаазны төрлүүд
            </a>
            <a
              href="#details"
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2.5 rounded-2xl text-sm font-semibold text-[#0F1E3A] hover:bg-white/70"
            >
              Онцлог
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2.5 rounded-2xl text-sm font-semibold text-[#0F1E3A] hover:bg-white/70"
            >
              Хэрхэн ажилладаг
            </a>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenCustomizer();
              }}
              className="mt-1 w-full rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-3 text-sm font-bold text-white cursor-pointer active:scale-[0.98] transition-transform"
            >
              Дуу сонгох
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Orbiting Hero Stage */}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-6 pb-8 sm:pt-8 sm:pb-12 flex flex-col items-center justify-center flex-1 gap-6 sm:gap-8">
        {/* Greeting + Animated Display Title */}
        <div className="text-center space-y-2 max-w-[760px]">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-xs sm:text-sm font-semibold text-[#2563EB]"
          >
            Сайн байна уу · Тавтай морил
          </motion.p>
          <h1 className="font-display font-bold uppercase text-[#0F1E3A] leading-[0.94] tracking-[-0.015em] text-[clamp(2.55rem,10.5vw,5.4rem)]">
            <AnimatedDisplayWord word="VINYL" delayStart={0.06} />{' '}
            <span className="text-[#2563EB]">
              <AnimatedDisplayWord word="FRAME" delayStart={0.26} />
            </span>
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="text-[13px] sm:text-[15.5px] font-medium leading-relaxed text-[#3B5279] max-w-[440px] mx-auto text-balance"
          >
            NFC винил дууны жааз. Эргэн тойрны картууд дээр дарж загвар бүрийг нээж үзээрэй.
          </motion.p>
        </div>

        {/* Orbiting Campaign Cards around Central Glowing Vinyl Disc */}
        <motion.div
          style={{ y: stageY, scale: stageScale }}
          className="orbit-pause-wrap relative w-[300px] h-[300px] sm:w-[440px] sm:h-[440px] lg:w-[500px] lg:h-[500px] flex items-center justify-center shrink-0"
        >
          {/* Soft Orbit Guide Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[10%] rounded-full border border-white/75 shadow-[inset_0_0_40px_rgba(255,255,255,0.6)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[22%] rounded-full border border-dashed border-[#2563EB]/20"
          />

          {/* Glowing Ambient Light behind Center Disc */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute w-[58%] h-[58%] rounded-full blur-3xl transition-opacity duration-700 ${
              isSitePlaying ? 'opacity-100 animate-backlight-pulse' : 'opacity-70 animate-backlight-pulse'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(96,165,250,0.68) 42%, rgba(37,99,235,0.18) 72%, rgba(37,99,235,0) 100%)',
            }}
          />

          {/* Central Spinning Blue-Label Vinyl Disc */}
          <motion.button
            type="button"
            onClick={onOpenCustomizer}
            initial={{ opacity: 0, scale: 0.78 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            aria-label="Дуу сонгох цонх нээх"
            className="relative z-20 w-[132px] h-[132px] sm:w-[196px] sm:h-[196px] lg:w-[220px] lg:h-[220px] rounded-full overflow-hidden shadow-[0_24px_60px_rgba(15,30,58,0.3)] ring-4 ring-white/85 cursor-pointer"
          >
            <img
              src={BLUE_VINYL_DISC_URL}
              alt="Цэнхэр шошготой хар винил пянз"
              className={`w-full h-full object-cover rounded-full scale-[1.06] select-none pointer-events-none will-change-transform ${
                isSitePlaying ? 'animate-vinyl-active' : 'animate-vinyl-slow'
              }`}
            />
          </motion.button>

          {/* Rotating Orbit Ring carrying upright clickable Glass Cards */}
          <div className="absolute inset-0 animate-orbit-cw will-change-transform z-30 pointer-events-none">
            {ORBIT_CARDS.map((card) => {
              const rad = (card.angleDeg * Math.PI) / 180;
              const radiusPct = 42;
              const leftPct = 50 + Math.cos(rad) * radiusPct;
              const topPct = 50 + Math.sin(rad) * radiusPct;

              return (
                <div
                  key={card.id}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
                >
                  <div className="animate-orbit-ccw will-change-transform">
                    <motion.button
                      type="button"
                      onClick={() => setActiveCard(card)}
                      whileHover={{ scale: 1.12, y: -3 }}
                      whileTap={{ scale: 0.94 }}
                      aria-label={`${card.title} дэлгэрэнгүй харах`}
                      className="glass-card-strong group w-[72px] sm:w-[104px] lg:w-[116px] rounded-2xl p-1.5 sm:p-2 text-left cursor-pointer transition-shadow hover:shadow-[0_18px_36px_rgba(37,99,235,0.28)]"
                    >
                      <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white">
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          loading="eager"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      </div>
                      <p className="mt-1 text-[9px] sm:text-[11px] font-bold text-[#0F1E3A] leading-tight line-clamp-1 px-0.5">
                        {card.title}
                      </p>
                    </motion.button>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Primary Hero CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <motion.button
            type="button"
            onClick={onScrollToProduct}
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="animate-shimmer inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-7 py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_rgba(37,99,235,0.34)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Жааз үзэх</span>
            <ArrowRight className="h-4 w-4" />
          </motion.button>
          <motion.button
            type="button"
            onClick={onOpenCustomizer}
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold text-[#0F1E3A] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Music className="h-4 w-4 text-[#2563EB]" />
            <span>Дуу сонгох</span>
          </motion.button>
        </motion.div>
      </div>

      {/* Frosted Marquee Strip */}
      <div className="relative z-10 w-full border-t border-b border-white/80 bg-white/45 backdrop-blur-md py-2.5 overflow-hidden marquee-track select-none">
        <div className="flex w-max animate-marquee-left">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="flex items-center gap-6 px-6 text-xs sm:text-[13px] font-semibold text-[#334B72] whitespace-nowrap"
            >
              <span>{item}</span>
              <span aria-hidden="true" className="text-[#2563EB]">·</span>
            </span>
          ))}
        </div>
      </div>

      {/* Interactive Glass Modal for Clicked Orbiting Card */}
      <AnimatePresence>
        {activeCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveCard(null)}
            className="fixed inset-0 z-[70] bg-[#0F1E3A]/35 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={activeCard.title}
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-strong w-full max-w-[380px] rounded-[28px] overflow-hidden"
            >
              <div className="relative aspect-[4/3] w-full bg-white overflow-hidden">
                <img
                  src={activeCard.imageUrl}
                  alt={activeCard.title}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setActiveCard(null)}
                  aria-label="Хаах"
                  className="absolute top-3 right-3 h-9 w-9 rounded-full bg-white/88 backdrop-blur-md text-[#0F1E3A] hover:bg-white flex items-center justify-center shadow-md cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#2563EB]">{activeCard.subtitle}</p>
                    <h3 className="text-xl font-bold text-[#0F1E3A] leading-tight">
                      {activeCard.title}
                    </h3>
                  </div>
                  {activeFramePrice && (
                    <span className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-3 py-1 text-xs font-bold tabular-nums whitespace-nowrap shrink-0">
                      {activeFramePrice}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#475D82] leading-relaxed">{activeCard.description}</p>
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeCard;
                      setActiveCard(null);
                      if (target.frameId && onSelectFrame) {
                        onSelectFrame(target.frameId);
                      }
                      if (target.action === 'songs') {
                        onOpenCustomizer();
                      } else {
                        onScrollToProduct();
                      }
                    }}
                    className="flex-1 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-5 py-3 text-sm font-bold transition-colors cursor-pointer"
                  >
                    {activeCard.action === 'songs' ? 'Дуу сонгох' : 'Энэ загварыг сонгох'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
