import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Menu, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { HERO_FEATURED_COUNT } from '../data/mongolianTracks';
import { useGlobalPlayer } from '../context/GlobalPlayerContext';

interface HeroSectionProps {
  onScrollToProduct: () => void;
  onOpenCustomizer: () => void;
}

const SWIPE_THRESHOLD_PX = 42;
const COVERFLOW_OFFSETS = [-3, -2, -1, 0, 1, 2, 3] as const;

function getInitial(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '♪';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

function hexToLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return 0.15;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return 0.15;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function useSampledBackdropTheme(
  imageUrl: string | undefined,
  fallbackHex: string
): { tint: string; isLight: boolean } {
  const [theme, setTheme] = useState<{ tint: string; isLight: boolean }>(() => ({
    tint: fallbackHex,
    isLight: hexToLuminance(fallbackHex) > 0.58,
  }));

  useEffect(() => {
    setTheme({
      tint: fallbackHex,
      isLight: hexToLuminance(fallbackHex) > 0.58,
    });
    if (!imageUrl || typeof document === 'undefined') return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 120) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
        if (count > 0) {
          const avgR = Math.round(r / count);
          const avgG = Math.round(g / count);
          const avgB = Math.round(b / count);
          const luminance = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
          setTheme({
            tint: `rgb(${avgR}, ${avgG}, ${avgB})`,
            isLight: luminance > 0.58,
          });
        }
      } catch {
        // Cross-origin canvas read blocked — keep hex-derived fallback theme
      }
    };
    img.src = imageUrl;
    return () => {
      cancelled = true;
    };
  }, [imageUrl, fallbackHex]);

  return theme;
}

export function HeroSection({ onScrollToProduct, onOpenCustomizer }: HeroSectionProps) {
  const {
    queue,
    activeIndex,
    currentSong,
    currentArtworkUrl,
    isPlaying,
    isBuffering,
    positionMs,
    durationMs,
    hasInteracted,
    selectTrackIndex,
    togglePlayPause,
    prevTrack,
    nextTrack,
    seekToMs,
    resolveArtwork,
  } = useGlobalPlayer();

  const [menuOpen, setMenuOpen] = useState(false);
  const [failedArtUrls, setFailedArtUrls] = useState<Record<string, boolean>>({});
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingCarousel, setIsDraggingCarousel] = useState(false);

  const swipeStartRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    locked: 'none' | 'horizontal' | 'vertical';
  } | null>(null);
  const suppressCardClickRef = useRef(false);

  const heroBackdropSong = queue[activeIndex] || currentSong;
  const heroArtUrl = heroBackdropSong
    ? resolveArtwork(heroBackdropSong, 'large')
    : currentArtworkUrl;
  const showBackdropImg = Boolean(heroArtUrl && !failedArtUrls[heroArtUrl]);
  const { tint: backdropTint, isLight: isLightBackdrop } = useSampledBackdropTheme(
    heroArtUrl,
    heroBackdropSong.sleeveBg
  );

  const progressRatio =
    durationMs > 0 ? Math.max(0, Math.min(1, positionMs / durationMs)) : 0;

  const handleSeekBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || durationMs <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekToMs(ratio * durationMs);
  };

  // Touch + mouse drag swipe left/right on the 3D coverflow carousel
  const handleCarouselPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      locked: 'none',
    };
  };

  const handleCarouselPointerMove = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.locked === 'none') {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        start.locked = 'horizontal';
        setIsDraggingCarousel(true);
      } else {
        start.locked = 'vertical';
        return;
      }
    }

    if (start.locked === 'horizontal') {
      if (e.cancelable) e.preventDefault();
      setDragOffsetX(Math.max(-130, Math.min(130, dx * 0.55)));
    }
  };

  const finishCarouselSwipe = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const wasHorizontal = start.locked === 'horizontal';
    swipeStartRef.current = null;
    setDragOffsetX(0);
    setIsDraggingCarousel(false);

    if (wasHorizontal && Math.abs(dx) >= SWIPE_THRESHOLD_PX) {
      suppressCardClickRef.current = true;
      window.setTimeout(() => {
        suppressCardClickRef.current = false;
      }, 260);
      if (dx < 0) selectTrackIndex((activeIndex + 1) % featuredCount, isPlaying || !hasInteracted);
      else selectTrackIndex((activeIndex - 1 + featuredCount) % featuredCount, isPlaying || !hasInteracted);
    }
  };

  // Hero 3D coverflow cycles over a featured top subset (never rendering all 100 covers in the hero)
  const featuredCount = Math.min(HERO_FEATURED_COUNT, queue.length);
  const heroCenterIndex = activeIndex < featuredCount ? activeIndex : 0;

  return (
    <section
      className={`relative min-h-[100dvh] w-full flex flex-col justify-between overflow-x-clip overflow-y-clip touch-pan-y select-none transition-colors duration-500 ${
        isLightBackdrop ? 'text-[#141413]' : 'text-white'
      }`}
    >
      {/* Full-bleed heavily blurred artwork backdrop that crossfades per song */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-colors duration-500 ${
          isLightBackdrop ? 'bg-[#EFECE6]' : 'bg-[#0E0F12]'
        }`}
      >
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={`hero-bg-${heroBackdropSong.id}`}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
            style={{
              background: isLightBackdrop
                ? `radial-gradient(ellipse 90% 75% at 50% 42%, ${backdropTint} 0%, #F4F1EA 100%)`
                : `radial-gradient(ellipse 90% 75% at 50% 42%, ${heroBackdropSong.sleeveAccent}66 0%, ${backdropTint} 54%, #0B0C0F 100%)`,
            }}
          >
            {showBackdropImg && heroArtUrl && (
              <img
                src={heroArtUrl}
                alt=""
                width={640}
                height={640}
                decoding="async"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.28] blur-[46px] saturate-140 transition-opacity duration-500 ${
                  isLightBackdrop ? 'opacity-72' : 'opacity-82'
                }`}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Adaptive contrast scrim (frosted light on bright covers, atmospheric dark on dark covers) */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: isLightBackdrop
              ? 'linear-gradient(180deg, rgba(246,243,237,0.58) 0%, rgba(246,243,237,0.34) 40%, rgba(246,243,237,0.72) 80%, rgba(246,243,237,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(10,11,14,0.52) 0%, rgba(10,11,14,0.28) 38%, rgba(10,11,14,0.68) 78%, rgba(10,11,14,0.88) 100%)',
          }}
        />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-30 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-3.5 sm:py-5 flex items-center justify-between gap-4">
        <a
          href="#"
          className={`font-display text-lg sm:text-xl font-bold tracking-[0.04em] whitespace-nowrap shrink-0 transition-colors duration-500 hover:opacity-80 ${
            isLightBackdrop ? 'text-[#141413]' : 'text-white drop-shadow-sm'
          }`}
        >
          VINYL FRAME
        </a>

        <nav
          className={`hidden md:flex items-center gap-7 text-[13px] font-medium transition-colors duration-500 ${
            isLightBackdrop ? 'text-[#141413]/80' : 'text-white/85'
          }`}
        >
          <a
            href="#product"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              isLightBackdrop ? 'hover:text-[#141413]' : 'hover:text-white'
            }`}
          >
            Жаазны төрлүүд
          </a>
          <a
            href="#details"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              isLightBackdrop ? 'hover:text-[#141413]' : 'hover:text-white'
            }`}
          >
            Онцлог
          </a>
          <a
            href="#how-it-works"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              isLightBackdrop ? 'hover:text-[#141413]' : 'hover:text-white'
            }`}
          >
            Хэрхэн ажилладаг
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCustomizer}
            className={`hidden sm:inline-flex items-center justify-center rounded-full px-5 py-2 text-xs font-bold transition-colors duration-500 whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
              isLightBackdrop
                ? 'bg-[#141413] text-[#F2EFE9] hover:bg-[#912822]'
                : 'bg-white text-[#141413] hover:bg-[#F2EFE9]'
            }`}
          >
            Жагсаалт үүсгэх
          </button>
          <button
            type="button"
            aria-label="Цэс нээх"
            onClick={() => setMenuOpen((v) => !v)}
            className={`md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md cursor-pointer active:scale-95 transition-all duration-500 ${
              isLightBackdrop
                ? 'border-[#141413]/20 bg-white/60 text-[#141413]'
                : 'border-white/25 bg-black/25 text-white'
            }`}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile slide-down nav */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`md:hidden absolute top-[60px] inset-x-4 z-40 rounded-2xl border backdrop-blur-xl p-4 shadow-2xl flex flex-col gap-3 ${
              isLightBackdrop
                ? 'border-black/15 bg-white/92 text-[#141413]'
                : 'border-white/22 bg-[#121418]/92 text-white'
            }`}
          >
            <a
              href="#product"
              onClick={() => setMenuOpen(false)}
              className={`py-2 text-sm font-medium border-b ${
                isLightBackdrop ? 'border-black/10' : 'border-white/12'
              }`}
            >
              Жаазны төрлүүд
            </a>
            <a
              href="#details"
              onClick={() => setMenuOpen(false)}
              className={`py-2 text-sm font-medium border-b ${
                isLightBackdrop ? 'border-black/10' : 'border-white/12'
              }`}
            >
              Онцлог
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMenuOpen(false)}
              className={`py-2 text-sm font-medium border-b ${
                isLightBackdrop ? 'border-black/10' : 'border-white/12'
              }`}
            >
              Хэрхэн ажилладаг
            </a>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenCustomizer();
              }}
              className="mt-1 w-full rounded-full bg-[#912822] px-4 py-2.5 text-sm font-bold text-white cursor-pointer active:scale-[0.98] transition-transform"
            >
              Жагсаалт үүсгэх
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Stage: Title + 3D Coverflow Carousel + Player Controls + 'Жааз үзэх' */}
      <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-3 sm:px-6 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-1 gap-3.5 sm:gap-5">
        <div className="text-center space-y-1">
          <h1
            className={`font-display font-bold uppercase tracking-[0.06em] text-[clamp(2rem,8.5vw,3.6rem)] leading-[0.92] transition-colors duration-500 ${
              isLightBackdrop ? 'text-[#141413]' : 'text-white/95 drop-shadow-md'
            }`}
          >
            VINYL FRAME
          </h1>
          <p
            className={`text-[11px] sm:text-xs font-medium transition-colors duration-500 ${
              isLightBackdrop ? 'text-[#141413]/75' : 'text-white/75'
            }`}
          >
            NFC винил дууны жааз
          </p>
        </div>

        {/* 3D COVERFLOW CAROUSEL */}
        <div
          onPointerDown={handleCarouselPointerDown}
          onPointerMove={handleCarouselPointerMove}
          onPointerUp={finishCarouselSwipe}
          onPointerCancel={finishCarouselSwipe}
          style={{ perspective: '1100px' }}
          className="relative w-full max-w-[920px] h-[204px] sm:h-[300px] flex items-center justify-center overflow-visible cursor-grab active:cursor-grabbing touch-pan-y"
        >
          <div className="relative w-full h-full flex items-center justify-center [transform-style:preserve-3d]">
            {COVERFLOW_OFFSETS.map((offset) => {
              const trackIndex =
                (((heroCenterIndex + offset) % featuredCount) + featuredCount) % featuredCount;
              const song = queue[trackIndex];
              const artUrl = resolveArtwork(song, 'large');
              const showImg = Boolean(artUrl && !failedArtUrls[artUrl]);
              const isCenter = offset === 0;
              const abs = Math.abs(offset);

              // 3D coverflow transforms: flat large center, angled smaller side cards
              const baseTranslateX =
                offset === 0
                  ? 0
                  : Math.sign(offset) * (abs === 1 ? 128 : abs === 2 ? 210 : 270);
              const rotateY = offset === 0 ? 0 : Math.sign(offset) * (abs === 1 ? -38 : abs === 2 ? -50 : -58);
              const scale = isCenter ? 1 : abs === 1 ? 0.78 : abs === 2 ? 0.6 : 0.48;
              const translateZ = isCenter ? 48 : abs === 1 ? -40 : abs === 2 ? -120 : -180;
              const opacity = isCenter ? 1 : abs === 1 ? 0.92 : abs === 2 ? 0.5 : 0;
              const zIndex = 30 - abs * 6;

              return (
                <motion.button
                  key={`${song.id}-${trackIndex}`}
                  type="button"
                  data-carousel-card="true"
                  aria-label={isCenter ? song.title : `${song.title} сонгох`}
                  onClick={() => {
                    if (suppressCardClickRef.current) return;
                    if (!isCenter) {
                      selectTrackIndex(trackIndex, isPlaying || !hasInteracted);
                    }
                  }}
                  animate={{
                    x: baseTranslateX + dragOffsetX * (isCenter ? 1 : 0.65),
                    rotateY,
                    scale,
                    z: translateZ,
                    opacity,
                  }}
                  transition={
                    isDraggingCarousel
                      ? { type: 'tween', duration: 0.06 }
                      : { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }
                  }
                  style={{ zIndex, transformStyle: 'preserve-3d' }}
                  className={`absolute w-[198px] h-[198px] sm:w-[272px] sm:h-[272px] rounded-3xl overflow-hidden shadow-[0_26px_64px_rgba(0,0,0,0.58)] focus:outline-none ${
                    isCenter
                      ? 'ring-1 ring-white/30 cursor-grab active:cursor-grabbing'
                      : 'ring-1 ring-white/15 cursor-pointer'
                  }`}
                >
                  {/* Card Artwork */}
                  <div
                    className="absolute inset-0 flex items-center justify-center"
                    style={
                      showImg
                        ? undefined
                        : {
                            background: `radial-gradient(circle at 28% 24%, ${song.sleeveAccent} 0%, ${song.sleeveBg} 72%, #0D1117 100%)`,
                          }
                    }
                  >
                    {showImg && artUrl ? (
                      <img
                        src={artUrl}
                        alt={song.title}
                        width={640}
                        height={640}
                        decoding="async"
                        loading={abs <= 1 ? 'eager' : 'lazy'}
                        draggable={false}
                        onError={() =>
                          setFailedArtUrls((prev) => ({ ...prev, [artUrl]: true }))
                        }
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    ) : (
                      <span className="font-display text-6xl font-bold text-white/95 drop-shadow-md">
                        {getInitial(song.title)}
                      </span>
                    )}
                  </div>

                  {/* Subtle specular sheen on angled side cards */}
                  {!isCenter && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-black/28"
                    />
                  )}

                  {/* Center Card Title + Artist Overlay */}
                  {isCenter && (
                    <div className="absolute inset-x-0 bottom-0 pt-14 pb-3.5 px-4 text-left bg-gradient-to-t from-black/88 via-black/55 to-transparent">
                      <p className="text-base sm:text-lg font-extrabold text-white leading-tight truncate drop-shadow">
                        {song.title}
                      </p>
                      <p className="text-xs sm:text-[13px] font-medium text-white/80 truncate mt-0.5">
                        {song.artist}
                      </p>
                    </div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Player Controls BELOW the Carousel (Prev / Large Play-Pause / Next + Progress Bar) */}
        <div className="w-full max-w-[360px] px-2 space-y-2.5 sm:space-y-3.5">
          {/* Progress Bar with elapsed / total time (tap to seek) */}
          <div className="space-y-1.5">
            <div
              role="slider"
              aria-label="Дууны явц"
              aria-valuemin={0}
              aria-valuemax={Math.round(durationMs / 1000)}
              aria-valuenow={Math.round(positionMs / 1000)}
              tabIndex={0}
              onClick={handleSeekBar}
              className="group relative h-4 flex items-center cursor-pointer"
            >
              <div
                className={`w-full h-1.5 rounded-full overflow-hidden transition-colors duration-500 ${
                  isLightBackdrop ? 'bg-[#141413]/18' : 'bg-white/25'
                }`}
              >
                <div
                  className={`h-full rounded-full transition-[width,background-color] duration-150 ${
                    isLightBackdrop ? 'bg-[#141413]' : 'bg-white'
                  }`}
                  style={{ width: `${progressRatio * 100}%` }}
                />
              </div>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full shadow transition-all group-hover:scale-125 ${
                  isLightBackdrop ? 'bg-[#141413]' : 'bg-white'
                }`}
                style={{ left: `${progressRatio * 100}%` }}
              />
            </div>

            <div
              className={`flex items-center justify-between text-[11px] font-semibold tabular-nums transition-colors duration-500 ${
                isLightBackdrop ? 'text-[#141413]/80' : 'text-white/75'
              }`}
            >
              <span>{formatDuration(positionMs / 1000)}</span>
              <span
                className={`text-[10.5px] font-medium transition-colors duration-500 ${
                  isLightBackdrop ? 'text-[#141413]/72' : 'text-white/70'
                }`}
              >
                {isBuffering && !isPlaying
                  ? 'Ачаалж байна...'
                  : isPlaying
                    ? 'Тоглож байна'
                    : 'Дарж дууг эхлүүлнэ үү'}
              </span>
              <span>{formatDuration(durationMs / 1000)}</span>
            </div>
          </div>

          {/* Centered Transport Controls */}
          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              data-player-control="true"
              onClick={prevTrack}
              aria-label="Өмнөх дуу"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all duration-300 active:scale-90 cursor-pointer ${
                isLightBackdrop
                  ? 'text-[#141413]/90 hover:text-[#141413] hover:bg-black/10'
                  : 'text-white/90 hover:text-white hover:bg-white/12'
              }`}
            >
              <SkipBack className="h-6 w-6 fill-current" />
            </button>

            <button
              type="button"
              data-player-control="true"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Түр зогсоох' : 'Тоглуулах'}
              className={`h-16 w-16 rounded-full shadow-[0_14px_34px_rgba(0,0,0,0.32)] flex items-center justify-center transition-all duration-300 active:scale-92 cursor-pointer ${
                isLightBackdrop
                  ? 'bg-[#141413] text-[#F2EFE9] hover:bg-[#912822]'
                  : 'bg-white text-[#141413] hover:bg-[#F2EFE9]'
              }`}
            >
              {isBuffering && !isPlaying ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              data-player-control="true"
              onClick={nextTrack}
              aria-label="Дараагийн дуу"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all duration-300 active:scale-90 cursor-pointer ${
                isLightBackdrop
                  ? 'text-[#141413]/90 hover:text-[#141413] hover:bg-black/10'
                  : 'text-white/90 hover:text-white hover:bg-white/12'
              }`}
            >
              <SkipForward className="h-6 w-6 fill-current" />
            </button>
          </div>
        </div>

        {/* Prominent 'Жааз үзэх' Button */}
        <motion.button
          type="button"
          onClick={onScrollToProduct}
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className="animate-shimmer inline-flex items-center justify-center rounded-full bg-[#912822] px-9 py-3.5 text-sm font-bold tracking-[0.02em] text-[#F2EFE9] hover:bg-[#761E19] transition-colors cursor-pointer shadow-[0_14px_32px_rgba(145,40,34,0.42)] whitespace-nowrap"
        >
          Жааз үзэх
        </motion.button>
      </div>
    </section>
  );
}
