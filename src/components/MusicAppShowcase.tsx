import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BatteryCharging,
  Bluetooth,
  ChevronRight,
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { BLUE_VINYL_DISC_URL, FRAME_PRODUCTS, MONGOLIAN_SONGS } from '../data/catalog';
import { calculateFramePrice, formatMntPrice, FrameVersionId } from '../data/frameVersions';
import type { FrameProduct } from '../types';

interface MusicAppShowcaseProps {
  selectedFrame: FrameProduct;
  selectedVersion: FrameVersionId;
  isSitePlaying: boolean;
  onToggleSiteAudio: () => void;
  onSelectFrame: (frameId: string) => void;
  onSelectVersion: (versionId: FrameVersionId) => void;
  onOpenSongsWindow: () => void;
  onScrollToProduct: () => void;
}

const DISC_COLORS = [
  { id: 'c1', label: 'Тэнгэр', outer: '#1E3A8A', ring: '#60A5FA', core: '#DBEAFE' },
  { id: 'c2', label: 'Цагаан мөнгө', outer: '#64748B', ring: '#CBD5E1', core: '#F8FAFC' },
  { id: 'c3', label: 'Ногоон уул', outer: '#0F766E', ring: '#5EEAD4', core: '#CCFBF1' },
  { id: 'c4', label: 'Ягаан үүл', outer: '#9D174D', ring: '#F472B6', core: '#FCE7F3' },
  { id: 'c5', label: 'Шаргал нар', outer: '#B45309', ring: '#FCD34D', core: '#FEF3C7' },
  { id: 'c6', label: 'Үүлэн ягаан', outer: '#4338CA', ring: '#A5B4FC', core: '#E0E7FF' },
];

const TRENDING_ROWS: Array<{
  id: string;
  versionId: FrameVersionId;
  title: string;
  subtitle: string;
  tag: string;
  icon: typeof Bluetooth;
  tint: string;
}> = [
  {
    id: 'tr-bt',
    versionId: 'bluetooth',
    title: 'Bluetooth-тэй загвар',
    subtitle: 'Утсандаа шууд холбоод жаазнаасаа хөгжмөө тоглуулна (9 / 12 / 16).',
    tag: 'Шинэ',
    icon: Bluetooth,
    tint: 'from-[#2563EB] to-[#38BDF8]',
  },
  {
    id: 'tr-re',
    versionId: 'rechargeable',
    title: 'Цэнэглэдэг гэрэлтэй',
    subtitle: 'Утасгүй цэнэглээд хүссэн тавиур, ширээн дээрээ цэвэрхэн байрлуулна.',
    tag: 'Эрэлттэй',
    icon: BatteryCharging,
    tint: 'from-[#0EA5E9] to-[#22D3EE]',
  },
  {
    id: 'tr-st',
    versionId: 'standard',
    title: 'Энгийн эргэдэг гэрэлтэй',
    subtitle: 'Сонгодог эргэдэг пянз ба зөөлөн дулаан арын гэрэлтэй бэлгийн шийдэл.',
    tag: 'Сонгодог',
    icon: Sparkles,
    tint: 'from-[#4F46E5] to-[#60A5FA]',
  },
];

export function MusicAppShowcase({
  selectedFrame,
  selectedVersion,
  isSitePlaying,
  onToggleSiteAudio,
  onSelectFrame,
  onSelectVersion,
  onOpenSongsWindow,
  onScrollToProduct,
}: MusicAppShowcaseProps) {
  const [selectedColorId, setSelectedColorId] = useState(DISC_COLORS[0].id);
  const [playerTrackIdx, setPlayerTrackIdx] = useState(0);

  const activeColor = useMemo(
    () => DISC_COLORS.find((c) => c.id === selectedColorId) || DISC_COLORS[0],
    [selectedColorId]
  );

  const featuredSongs = useMemo(() => MONGOLIAN_SONGS.slice(0, 6), []);
  const activeTrack = featuredSongs[playerTrackIdx % featuredSongs.length];

  const handleChooseDiscPreview = (id: string) => {
    setSelectedColorId(id);
  };

  const handlePrev = () => {
    setPlayerTrackIdx((i) => (i - 1 + featuredSongs.length) % featuredSongs.length);
  };

  const handleNext = () => {
    setPlayerTrackIdx((i) => (i + 1) % featuredSongs.length);
  };

  return (
    <div className="relative z-10 w-full space-y-12 sm:space-y-16 py-10 sm:py-14 overflow-x-clip">
      {/* 1. Шинэ гаргалт — Horizontal Glass Carousel */}
      <section className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-end justify-between gap-3"
        >
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">Шинэ цуглуулга</p>
            <h2 className="font-display font-bold text-[clamp(1.65rem,3.4vw,2.35rem)] leading-tight text-[#0F1E3A]">
              Шинэ гаргалт
            </h2>
          </div>
          <button
            type="button"
            onClick={onScrollToProduct}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
          >
            <span>Бүгд</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </motion.div>

        <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x snap-mandatory scroll-smooth no-scrollbar">
          {FRAME_PRODUCTS.map((frame, idx) => {
            const isActive = frame.id === selectedFrame.id;
            const basePrice = calculateFramePrice(frame.discCount, 'standard', 'vinyl');
            return (
              <motion.button
                key={frame.id}
                type="button"
                onClick={() => {
                  onSelectFrame(frame.id);
                  onScrollToProduct();
                }}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className={`snap-start flex-none basis-[160px] w-[160px] max-w-[44vw] sm:basis-[178px] sm:w-[178px] lg:basis-[205px] lg:w-[205px] glass-card rounded-3xl p-2.5 text-left transition-all cursor-pointer flex flex-col gap-2 ${
                  isActive ? 'ring-2 ring-[#2563EB] bg-white/85' : ''
                }`}
              >
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-white shadow-inner">
                  <img
                    src={frame.imageUrl}
                    alt={frame.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <span className="absolute top-2 left-2 rounded-full bg-[#0F1E3A]/82 backdrop-blur-sm text-white px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    {frame.discCount} диск
                  </span>
                </div>
                <div className="min-w-0 px-0.5 pb-0.5">
                  <p className="text-[13px] sm:text-sm font-bold text-[#0F1E3A] leading-tight line-clamp-2 break-words">
                    {frame.name}
                  </p>
                  <p className="text-[11px] font-semibold text-[#2563EB] mt-0.5 tabular-nums line-clamp-1">
                    {formatMntPrice(basePrice.totalPrice)}
                  </p>
                </div>
              </motion.button>
            );
          })}

          {featuredSongs.slice(0, 4).map((song, idx) => (
            <motion.button
              key={`nr-${song.id}`}
              type="button"
              onClick={onOpenSongsWindow}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.24 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="snap-start flex-none basis-[160px] w-[160px] max-w-[44vw] sm:basis-[178px] sm:w-[178px] lg:basis-[205px] lg:w-[205px] glass-card rounded-3xl p-2.5 text-left transition-all cursor-pointer flex flex-col gap-2"
            >
              <div
                className="relative aspect-square w-full rounded-2xl overflow-hidden flex items-center justify-center shadow-inner"
                style={{
                  background: `radial-gradient(circle at 30% 25%, ${song.sleeveAccent}55 0%, ${song.sleeveBg} 75%)`,
                }}
              >
                <div className="w-[72%] h-[72%] rounded-full overflow-hidden shadow-lg">
                  <img
                    src={BLUE_VINYL_DISC_URL}
                    alt=""
                    loading="lazy"
                    className={`w-full h-full object-cover scale-[1.06] ${
                      isSitePlaying ? 'animate-vinyl-slow' : ''
                    }`}
                  />
                </div>
              </div>
              <div className="min-w-0 px-0.5 pb-0.5">
                <p className="text-[13px] sm:text-sm font-bold text-[#0F1E3A] leading-tight line-clamp-2 break-words">
                  {song.title}
                </p>
                <p className="text-[11px] text-[#475D82] mt-0.5 line-clamp-1">{song.artist}</p>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* 2. Одоо эрэлттэй — Wide Glass Rows */}
      <section className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="text-xs font-semibold text-[#2563EB]">Хамгийн их сонгогддог</p>
          <h2 className="font-display font-bold text-[clamp(1.65rem,3.4vw,2.35rem)] leading-tight text-[#0F1E3A]">
            Одоо эрэлттэй
          </h2>
        </motion.div>

        <div className="space-y-3">
          {TRENDING_ROWS.map((row, idx) => {
            const Icon = row.icon;
            const active = selectedVersion === row.versionId;
            return (
              <motion.button
                key={row.id}
                type="button"
                onClick={() => {
                  onSelectVersion(row.versionId);
                  onScrollToProduct();
                }}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: idx * 0.07, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -2, scale: 1.008 }}
                whileTap={{ scale: 0.985 }}
                className={`w-full glass-card rounded-3xl p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4 text-left cursor-pointer transition-all ${
                  active ? 'ring-2 ring-[#2563EB] bg-white/85' : ''
                }`}
              >
                <span
                  className={`h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-br ${row.tint} text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_rgba(37,99,235,0.25)]`}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#0F1E3A] leading-tight">
                      {row.title}
                    </h3>
                    <span className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap">
                      {row.tag}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#475D82] mt-0.5 leading-snug line-clamp-2">
                    {row.subtitle}
                  </p>
                </div>
                <span className="h-9 w-9 rounded-full bg-white/85 border border-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-sm">
                  <ChevronRight className="h-4.5 w-4.5" />
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 3. Clean White "Choose a Disc" Section + Minimal Player Card */}
      <section className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Choose a Disc — Crisp White Reference Card */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 rounded-[32px] bg-white border border-white/90 shadow-[0_22px_54px_rgba(37,99,235,0.12)] p-6 sm:p-8 flex flex-col items-center justify-between gap-6"
        >
          <div className="text-center space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F1E3A]">Дискээ сонго</h2>
            <p className="text-xs sm:text-sm text-[#647AA0]">
              Өөрийн дуртай өнгө болон дуутай жижиг дискүүдээ бүрдүүлээрэй
            </p>
          </div>

          {/* Big Preview Disc */}
          <div className="relative flex items-center justify-center py-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full blur-2xl opacity-55 transition-colors duration-500"
              style={{
                background: `radial-gradient(circle, ${activeColor.ring} 0%, rgba(255,255,255,0) 70%)`,
              }}
            />
            <motion.div
              key={activeColor.id}
              initial={{ scale: 0.9, rotate: -18, opacity: 0.7 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full flex items-center justify-center shadow-[0_18px_40px_rgba(15,30,58,0.2)]"
              style={{
                background: `repeating-radial-gradient(circle at center, ${activeColor.outer} 0px, ${activeColor.outer} 3px, #111827 4px, ${activeColor.outer} 5.5px)`,
              }}
            >
              <div
                className="w-[44%] h-[44%] rounded-full flex items-center justify-center shadow-inner border border-white/60"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${activeColor.core}, ${activeColor.ring})`,
                }}
              >
                <span className="w-[26%] h-[26%] rounded-full bg-white shadow-sm" />
              </div>
            </motion.div>
          </div>

          {/* Colorful Discs Grid */}
          <div className="w-full grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-3">
            {DISC_COLORS.map((disc) => {
              const selected = disc.id === activeColor.id;
              return (
                <button
                  key={disc.id}
                  type="button"
                  onClick={() => handleChooseDiscPreview(disc.id)}
                  aria-label={disc.label}
                  aria-pressed={selected}
                  className={`group flex flex-col items-center gap-1.5 rounded-2xl p-2 transition-all cursor-pointer active:scale-95 ${
                    selected
                      ? 'bg-[#EFF6FF] ring-2 ring-[#2563EB]'
                      : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-md transition-transform group-hover:scale-105"
                    style={{
                      background: `repeating-radial-gradient(circle at center, ${disc.outer} 0px, ${disc.outer} 2px, #0F172A 3px)`,
                    }}
                  >
                    <span
                      className="w-[44%] h-[44%] rounded-full flex items-center justify-center"
                      style={{ backgroundColor: disc.ring }}
                    >
                      <span className="w-[34%] h-[34%] rounded-full bg-white" />
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-[#334B72] line-clamp-1">
                    {disc.label}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.button
            type="button"
            onClick={onOpenSongsWindow}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            className="w-full sm:w-auto sm:min-w-[240px] rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-8 py-3.5 text-sm font-bold shadow-[0_12px_28px_rgba(37,99,235,0.34)] transition-colors cursor-pointer"
          >
            Үргэлжлүүлэх
          </motion.button>
        </motion.div>

        {/* Clean Minimal Glass Player Card */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 glass-card-strong rounded-[32px] p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB]">
              <Disc3 className="h-4 w-4" />
              <span>Одоо тоглож байна</span>
            </span>
            <span className="flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
              <span
                className={`w-[2.5px] h-full rounded-full bg-[#2563EB] origin-bottom ${
                  isSitePlaying ? 'animate-eq-1' : 'scale-y-[0.3] opacity-45'
                }`}
              />
              <span
                className={`w-[2.5px] h-full rounded-full bg-[#2563EB] origin-bottom ${
                  isSitePlaying ? 'animate-eq-2' : 'scale-y-[0.55] opacity-45'
                }`}
              />
              <span
                className={`w-[2.5px] h-full rounded-full bg-[#2563EB] origin-bottom ${
                  isSitePlaying ? 'animate-eq-3' : 'scale-y-[0.35] opacity-45'
                }`}
              />
            </span>
          </div>

          <div className="flex flex-col items-center text-center gap-4">
            <button
              type="button"
              onClick={onToggleSiteAudio}
              aria-label={isSitePlaying ? 'Ая зогсоох' : 'Ая тоглуулах'}
              className="relative cursor-pointer group"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-4 rounded-full blur-2xl transition-opacity duration-500 ${
                  isSitePlaying ? 'opacity-85 animate-backlight-pulse' : 'opacity-30'
                }`}
                style={{
                  background:
                    'radial-gradient(circle, rgba(56,189,248,0.85) 0%, rgba(37,99,235,0.28) 55%, rgba(37,99,235,0) 75%)',
                }}
              />
              <div className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden shadow-[0_18px_38px_rgba(15,30,58,0.28)]">
                <img
                  src={BLUE_VINYL_DISC_URL}
                  alt="Цэнхэр шошготой винил пянз"
                  className={`w-full h-full object-cover rounded-full scale-[1.06] transition-transform duration-300 group-hover:scale-[1.09] ${
                    isSitePlaying ? 'animate-vinyl-play' : 'animate-vinyl-slow'
                  }`}
                />
              </div>
            </button>

            <div className="min-w-0 w-full space-y-0.5">
              <h3 className="text-lg font-bold text-[#0F1E3A] line-clamp-1">
                {activeTrack.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#475D82] line-clamp-1">
                {activeTrack.artist} · Демо винил ая
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Minimal Progress Bar */}
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-[#DCEBFF] overflow-hidden">
                <motion.div
                  animate={
                    isSitePlaying
                      ? { width: ['18%', '82%', '42%'] }
                      : { width: '34%' }
                  }
                  transition={
                    isSitePlaying
                      ? { duration: 9, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.4 }
                  }
                  className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8]"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-[#647AA0] tabular-nums">
                <span>{isSitePlaying ? 'Тоглож байна' : 'Зогссон'}</span>
                <span>0:30</span>
              </div>
            </div>

            {/* Minimal Controls */}
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Өмнөх ая"
                className="h-10 w-10 rounded-full bg-white/80 hover:bg-white text-[#0F1E3A] flex items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-transform"
              >
                <SkipBack className="h-4.5 w-4.5" />
              </button>

              <motion.button
                type="button"
                onClick={onToggleSiteAudio}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                aria-label={isSitePlaying ? 'Зогсоох' : 'Тоглуулах'}
                className="h-14 w-14 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center shadow-[0_12px_28px_rgba(37,99,235,0.4)] cursor-pointer"
              >
                {isSitePlaying ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="h-6 w-6 fill-current ml-0.5" />
                )}
              </motion.button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Дараах ая"
                className="h-10 w-10 rounded-full bg-white/80 hover:bg-white text-[#0F1E3A] flex items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-transform"
              >
                <SkipForward className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
