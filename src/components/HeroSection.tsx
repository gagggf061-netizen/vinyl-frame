import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import { buildTrackEmbedUrl, MONGOLIAN_TRACKS, useTrackArtworks } from '../data/mongolianTracks';
import { loadSpotifyIframeApi, SpotifyEmbedController } from '../utils/spotifyIframeApi';

interface HeroSectionProps {
  onScrollToProduct: () => void;
  onOpenCustomizer: () => void;
  onHeroPlayingChange: (isPlaying: boolean) => void;
}

const SWIPE_THRESHOLD_PX = 48;

const MARQUEE_ITEMS = [
  '6 · 9 · 12 · 16 дисктэй жааз',
  'Эргэдэг дулаан арын гэрэл',
  'NFC хүрэлтээр дуу шууд тоглоно',
  'Дурын дуу · өөрийн зураг',
  'Бэлгийн тансаг шийдэл',
];

function getInitial(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '♪';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

/**
 * Samples a muted dominant RGB color from an album cover image when CORS allows;
 * falls back cleanly to the track's built-in palette otherwise.
 */
function useSampledBackdropColor(
  imageUrl: string | undefined,
  fallbackHex: string
): string {
  const [sampled, setSampled] = useState<string>(fallbackHex);

  useEffect(() => {
    setSampled(fallbackHex);
    if (!imageUrl || typeof document === 'undefined') return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 12;
        canvas.height = 12;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 12, 12);
        const data = ctx.getImageData(0, 0, 12, 12).data;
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
          setSampled(
            `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`
          );
        }
      } catch {
        // Cross-origin canvas read blocked — keep fallbackHex
      }
    };
    img.src = imageUrl;
    return () => {
      cancelled = true;
    };
  }, [imageUrl, fallbackHex]);

  return sampled;
}

export function HeroSection({
  onScrollToProduct,
  onOpenCustomizer,
  onHeroPlayingChange,
}: HeroSectionProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isActuallyPlaying, setIsActuallyPlaying] = useState(false);
  const [embedMode, setEmbedMode] = useState<'controller' | 'iframe'>('controller');
  const [iframeAttemptKey, setIframeAttemptKey] = useState(0);
  const [failedArtUrls, setFailedArtUrls] = useState<Record<string, boolean>>({});
  const [dragOffsetX, setDragOffsetX] = useState(0);

  const heroEmbedHostRef = useRef<HTMLDivElement | null>(null);
  const heroControllerRef = useRef<SpotifyEmbedController | null>(null);
  const mountedUriRef = useRef<string | null>(null);
  const pendingUriRef = useRef<string | null>(
    MONGOLIAN_TRACKS[0]?.spotifyTrackId
      ? `spotify:track:${MONGOLIAN_TRACKS[0].spotifyTrackId}`
      : null
  );
  const wantsPlayRef = useRef(true);
  const hasInteractedRef = useRef(false);
  const isActuallyPlayingRef = useRef(false);
  const embedModeRef = useRef<'controller' | 'iframe'>('controller');

  const swipeStartRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    locked: 'none' | 'horizontal' | 'vertical';
  } | null>(null);

  const artworkMap = useTrackArtworks(MONGOLIAN_TRACKS);
  const activeSong = MONGOLIAN_TRACKS[activeIndex] || MONGOLIAN_TRACKS[0];
  const activeArtUrl = activeSong.spotifyTrackId
    ? artworkMap[activeSong.spotifyTrackId]
    : undefined;
  const showArtImage = Boolean(activeArtUrl && !failedArtUrls[activeArtUrl]);
  const backdropTint = useSampledBackdropColor(activeArtUrl, activeSong.sleeveBg);

  useEffect(() => {
    embedModeRef.current = embedMode;
  }, [embedMode]);

  useEffect(() => {
    isActuallyPlayingRef.current = isActuallyPlaying;
    onHeroPlayingChange(isActuallyPlaying);
  }, [isActuallyPlaying, onHeroPlayingChange]);

  const destroyHeroController = useCallback(() => {
    try {
      heroControllerRef.current?.destroy?.();
    } catch {
      // Ignore
    }
    heroControllerRef.current = null;
    mountedUriRef.current = null;
    if (heroEmbedHostRef.current) {
      heroEmbedHostRef.current.innerHTML = '';
    }
  }, []);

  const attemptControllerPlay = useCallback((uri?: string) => {
    const controller = heroControllerRef.current;
    const hostEl = heroEmbedHostRef.current;
    if (!controller || !hostEl || !hostEl.querySelector('iframe')) return false;
    try {
      if (uri && mountedUriRef.current !== uri) {
        mountedUriRef.current = uri;
        controller.loadUri(uri);
      }
      controller.play();
      return true;
    } catch {
      return false;
    }
  }, []);

  // Pre-load the official Spotify iFrame API controller immediately and attempt autoplay
  useEffect(() => {
    if (embedMode !== 'controller') return;
    const hostEl = heroEmbedHostRef.current;
    if (!hostEl) return;

    const initialUri = pendingUriRef.current;
    if (!initialUri) {
      setEmbedMode('iframe');
      return;
    }

    let cancelled = false;
    let settled = false;

    const switchToIframeFallback = () => {
      if (cancelled || settled) return;
      destroyHeroController();
      setIsActuallyPlaying(false);
      setEmbedMode('iframe');
    };

    const fallbackTimer = window.setTimeout(switchToIframeFallback, 4500);

    loadSpotifyIframeApi(4500)
      .then((api) => {
        if (cancelled) return;
        const liveHost = heroEmbedHostRef.current;
        if (!liveHost) return;

        destroyHeroController();
        const inner = document.createElement('div');
        inner.className = 'w-full h-[152px]';
        liveHost.appendChild(inner);

        const targetUri = pendingUriRef.current || initialUri;
        try {
          api.createController(
            inner,
            {
              uri: targetUri,
              width: '100%',
              height: 152,
            },
            (controller) => {
              window.clearTimeout(fallbackTimer);
              if (cancelled) {
                try {
                  controller.destroy?.();
                } catch {
                  // Ignore
                }
                inner.remove();
                return;
              }
              settled = true;
              heroControllerRef.current = controller;
              mountedUriRef.current = targetUri;

              const createdIframe = liveHost.querySelector('iframe');
              if (createdIframe) {
                createdIframe.classList.add('block', 'w-full', 'h-[152px]', 'border-0', 'rounded-2xl');
                createdIframe.setAttribute(
                  'allow',
                  'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'
                );
              }

              // Honest playing state: ONLY Spotify playback_update sets isActuallyPlaying
              controller.addListener('playback_update', (event) => {
                if (cancelled) return;
                if (typeof event?.data?.isPaused === 'boolean') {
                  setIsActuallyPlaying(!event.data.isPaused);
                }
              });

              controller.addListener('ready', () => {
                if (cancelled || !wantsPlayRef.current) return;
                try {
                  const desired = pendingUriRef.current;
                  if (desired && desired !== mountedUriRef.current) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Blocked until user gesture; global one-time listeners handle retry
                }
              });

              // Attempt immediate autoplay on load (honest state stays false if browser blocks it)
              if (wantsPlayRef.current) {
                try {
                  const desired = pendingUriRef.current;
                  if (desired && desired !== targetUri) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Blocked until user gesture
                }
              }
            }
          );
        } catch {
          window.clearTimeout(fallbackTimer);
          switchToIframeFallback();
        }
      })
      .catch(() => {
        window.clearTimeout(fallbackTimer);
        switchToIframeFallback();
      });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [embedMode, destroyHeroController]);

  // Clean up controller on unmount
  useEffect(() => {
    return () => {
      onHeroPlayingChange(false);
      destroyHeroController();
    };
  }, [destroyHeroController, onHeroPlayingChange]);

  // One-time global first-interaction listeners (pointerdown / touchstart / keydown / click)
  // If browser blocked autoplay on load, the very first interaction anywhere starts the hero song.
  useEffect(() => {
    let detached = false;
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'keydown',
      'click',
    ];

    const detach = () => {
      if (detached) return;
      detached = true;
      events.forEach((evt) => window.removeEventListener(evt, handleFirstInteraction, true));
    };

    const handleFirstInteraction = (e: Event) => {
      // If user interacted directly inside the Spotify iframe, don't interrupt it
      const target = e.target;
      if (target instanceof Element && target.closest('iframe')) {
        hasInteractedRef.current = true;
        detach();
        return;
      }

      hasInteractedRef.current = true;
      wantsPlayRef.current = true;
      detach();

      if (isActuallyPlayingRef.current) return;

      if (embedModeRef.current === 'controller') {
        attemptControllerPlay(pendingUriRef.current || undefined);
      } else {
        setIframeAttemptKey((k) => k + 1);
      }
    };

    events.forEach((evt) =>
      window.addEventListener(evt, handleFirstInteraction, { capture: true, passive: true })
    );

    return detach;
  }, [attemptControllerPlay]);

  const goToIndex = (nextIdx: number, dir: 1 | -1) => {
    const wrapped = (nextIdx + MONGOLIAN_TRACKS.length) % MONGOLIAN_TRACKS.length;
    const nextSong = MONGOLIAN_TRACKS[wrapped];
    const nextUri = nextSong?.spotifyTrackId ? `spotify:track:${nextSong.spotifyTrackId}` : null;

    hasInteractedRef.current = true;
    wantsPlayRef.current = true;
    setDirection(dir);
    setActiveIndex(wrapped);
    // Honest state: reset playing visual until Spotify confirms playback started for the new track
    setIsActuallyPlaying(false);

    if (nextUri) {
      pendingUriRef.current = nextUri;
      if (embedMode === 'controller') {
        attemptControllerPlay(nextUri);
      } else {
        setIframeAttemptKey((k) => k + 1);
      }
    }
  };

  // Horizontal swipe gesture (preserves vertical page scroll via touch-pan-y)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element | null)?.closest('button, a, iframe, input')) return;
    swipeStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      locked: 'none',
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.locked === 'none') {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        start.locked = 'horizontal';
      } else {
        start.locked = 'vertical';
        return;
      }
    }

    if (start.locked === 'horizontal') {
      setDragOffsetX(Math.max(-96, Math.min(96, dx * 0.45)));
    }
  };

  const finishSwipe = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const wasHorizontal = start.locked === 'horizontal';
    swipeStartRef.current = null;
    setDragOffsetX(0);

    if (wasHorizontal && Math.abs(dx) >= SWIPE_THRESHOLD_PX) {
      if (dx < 0) goToIndex(activeIndex + 1, 1);
      else goToIndex(activeIndex - 1, -1);
    }
  };

  // Compact sliding window of 7 dot indicators centered on activeIndex
  const totalTracks = MONGOLIAN_TRACKS.length;
  const maxDots = 7;
  const half = Math.floor(maxDots / 2);
  let dotStart = Math.max(0, activeIndex - half);
  let dotEnd = dotStart + maxDots;
  if (dotEnd > totalTracks) {
    dotEnd = totalTracks;
    dotStart = Math.max(0, dotEnd - maxDots);
  }
  const visibleDotIndices: number[] = [];
  for (let i = dotStart; i < dotEnd; i++) visibleDotIndices.push(i);

  return (
    <section
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      className="relative min-h-[100svh] w-full flex flex-col justify-between overflow-x-clip overflow-y-clip touch-pan-y select-none text-[#F8F6F2]"
    >
      {/* Dynamic Whole-Hero Background: blurred artwork + derived color crossfade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#141413]"
      >
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={`hero-bg-${activeSong.id}`}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 85% 70% at 50% 34%, ${activeSong.sleeveAccent}66 0%, ${backdropTint} 54%, #101216 100%)`,
            }}
          >
            {showArtImage && activeArtUrl && (
              <img
                src={activeArtUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover scale-125 blur-[44px] saturate-150 opacity-75"
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Readability scrim blending cleanly into the cream site below */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,18,22,0.52) 0%, rgba(16,18,22,0.34) 44%, rgba(16,18,22,0.68) 84%, rgba(234,234,231,0.92) 100%)',
          }}
        />
      </div>

      {/* Top Bar */}
      <header className="relative z-30 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-5 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#"
          className="font-display text-lg sm:text-xl font-bold tracking-[0.04em] text-white whitespace-nowrap shrink-0 drop-shadow-sm hover:opacity-85 transition-opacity"
        >
          VINYL FRAME
        </a>

        <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-white/85">
          <a href="#product" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Жаазны төрлүүд
          </a>
          <a href="#details" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Онцлог
          </a>
          <a
            href="#how-it-works"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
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
            className="hidden sm:inline-flex items-center justify-center rounded-full bg-white text-[#141413] px-5 py-2 text-xs font-bold hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            Жагсаалт үүсгэх
          </motion.button>
          <button
            type="button"
            aria-label="Цэс нээх"
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/25 backdrop-blur-md text-white cursor-pointer active:scale-95 transition-transform"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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
            className="md:hidden relative z-30 mx-4 mb-2 rounded-2xl border border-white/25 bg-[#121418]/90 backdrop-blur-xl p-4 shadow-xl flex flex-col gap-3 text-white"
          >
            <a
              href="#product"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-medium border-b border-white/12"
            >
              Жаазны төрлүүд
            </a>
            <a
              href="#details"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-medium border-b border-white/12"
            >
              Онцлог
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-medium border-b border-white/12"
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

      {/* Center Swipeable Mongolian Song Stage */}
      <div className="relative z-10 w-full max-w-[1060px] mx-auto px-4 sm:px-8 pt-2 pb-8 sm:pb-12 flex flex-col items-center flex-1 justify-center gap-4 sm:gap-5">
        <div className="text-center space-y-1">
          <p className="font-display font-bold uppercase tracking-[0.06em] text-white/95 drop-shadow-md text-[clamp(2.2rem,10.5vw,4.4rem)] leading-[0.92]">
            VINYL FRAME
          </p>
          <p className="text-xs sm:text-sm font-medium text-white/82 drop-shadow-sm max-w-[340px] mx-auto">
            NFC винил дууны жааз · хажуу тийш гүйлгэж дуу солиорой
          </p>
        </div>

        {/* Disc Stage with Slide Arrows */}
        <div className="relative w-full max-w-[440px] flex items-center justify-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => goToIndex(activeIndex - 1, -1)}
            aria-label="Өмнөх дуу"
            className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-black/32 hover:bg-black/52 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer shadow-lg"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* Vinyl Disc: spins & glows ONLY when Spotify playback has genuinely started */}
          <div className="relative flex-1 flex items-center justify-center min-w-0">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute w-[206px] h-[206px] sm:w-[254px] sm:h-[254px] rounded-full transition-opacity duration-500 ${
                isActuallyPlaying ? 'opacity-95 animate-backlight-pulse' : 'opacity-0'
              }`}
              style={{
                background: `radial-gradient(circle at 50% 50%, ${activeSong.sleeveAccent}AA 0%, transparent 70%)`,
              }}
            />

            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={activeSong.id}
                custom={direction}
                initial={{
                  opacity: 0,
                  x: direction > 0 ? 54 : -54,
                  scale: 0.9,
                  rotate: direction > 0 ? 12 : -12,
                }}
                animate={{ opacity: 1, x: dragOffsetX, scale: 1, rotate: 0 }}
                exit={{
                  opacity: 0,
                  x: direction > 0 ? -54 : 54,
                  scale: 0.9,
                  rotate: direction > 0 ? -12 : 12,
                }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-[186px] h-[186px] sm:w-[232px] sm:h-[232px] rounded-full p-2 shadow-[0_24px_56px_rgba(0,0,0,0.48)] flex items-center justify-center"
                style={{
                  background:
                    'repeating-radial-gradient(circle at center, #0F1115 0px, #0F1115 2px, #252830 3px, #12141A 4.5px)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 40deg, rgba(255,255,255,0.2) 0deg, transparent 52deg, rgba(255,255,255,0.12) 195deg, transparent 250deg)',
                  }}
                />

                <div
                  className={`relative z-10 w-[82%] h-[82%] rounded-full overflow-hidden border-2 border-white/40 flex items-center justify-center will-change-transform ${
                    isActuallyPlaying ? 'animate-vinyl-active' : ''
                  }`}
                  style={
                    showArtImage
                      ? undefined
                      : {
                          background: `radial-gradient(circle at 28% 24%, ${activeSong.sleeveAccent} 0%, ${activeSong.sleeveBg} 70%, #0D1117 100%)`,
                        }
                  }
                >
                  {showArtImage && activeArtUrl ? (
                    <img
                      src={activeArtUrl}
                      alt={activeSong.title}
                      draggable={false}
                      onError={() =>
                        setFailedArtUrls((prev) => ({ ...prev, [activeArtUrl]: true }))
                      }
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : (
                    <span className="font-display text-5xl sm:text-6xl font-bold text-white/95 drop-shadow-md">
                      {getInitial(activeSong.title)}
                    </span>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute z-20 w-[13%] h-[13%] rounded-full bg-[#F2EFE9] border-2 border-black/40 shadow-inner flex items-center justify-center"
                >
                  <span className="w-[38%] h-[38%] rounded-full bg-[#121316]" />
                </span>
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => goToIndex(activeIndex + 1, 1)}
            aria-label="Дараагийн дуу"
            className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-black/32 hover:bg-black/52 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shrink-0 active:scale-90 transition-all cursor-pointer shadow-lg"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Official Spotify Embed Direct Play Card (zero custom prev/stop/next controls) */}
        <div className="w-full max-w-[440px] rounded-3xl border border-white/22 bg-black/34 backdrop-blur-xl p-3 sm:p-4 shadow-[0_18px_40px_rgba(0,0,0,0.3)] space-y-2.5">
          <div className="flex items-center justify-between gap-3 px-1 min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`meta-${activeSong.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="min-w-0 flex-1"
              >
                <p className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                  {activeSong.title}
                </p>
                <p className="text-xs font-medium text-white/75 truncate mt-0.5">
                  {activeSong.artist}
                </p>
              </motion.div>
            </AnimatePresence>

            <span className="shrink-0 text-[11px] font-bold text-white/75 tabular-nums">
              {activeIndex + 1}/{totalTracks}
            </span>
          </div>

          {/* Official Spotify Embed (width 100%, height 152px, autoplay attempt) */}
          {activeSong.spotifyTrackId && (
            <div className="w-full h-[152px] min-h-[152px] overflow-hidden rounded-2xl bg-[#121212]">
              {embedMode === 'controller' ? (
                <div ref={heroEmbedHostRef} className="w-full h-[152px]" />
              ) : (
                <iframe
                  key={`${activeSong.spotifyTrackId}-${iframeAttemptKey}`}
                  title={activeSong.title}
                  src={`${buildTrackEmbedUrl(activeSong.spotifyTrackId)}&autoplay=1`}
                  width="100%"
                  height="152"
                  loading="eager"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  className="block w-full h-[152px] border-0 rounded-2xl"
                />
              )}
            </div>
          )}

          <p className="text-center text-[11px] font-medium text-white/75 px-1">
            {isActuallyPlaying
              ? 'Тоглож байна'
              : 'Дэлгэц дээр нэг удаа товшоод дууг эхлүүлээрэй'}
          </p>
        </div>

        {/* Dots Indicator + Primary Scroll CTA */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Дууны жагсаалт">
            {visibleDotIndices.map((idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`dot-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${idx + 1}-р дуу: ${MONGOLIAN_TRACKS[idx].title}`}
                  onClick={() => goToIndex(idx, idx > activeIndex ? 1 : -1)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    active ? 'w-6 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>

          <motion.button
            type="button"
            onClick={onScrollToProduct}
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="animate-shimmer inline-flex items-center justify-center rounded-full bg-[#912822] px-8 py-3 text-[13px] font-bold tracking-[0.02em] text-[#F2EFE9] hover:bg-[#761E19] transition-colors cursor-pointer shadow-[0_12px_28px_rgba(145,40,34,0.34)] whitespace-nowrap"
          >
            Жааз үзэх
          </motion.button>
        </div>
      </div>

      {/* Tasteful subtle horizontal marquee strip */}
      <div className="relative z-10 w-full border-t border-black/10 bg-[#ECE7DE]/90 py-2.5 overflow-hidden marquee-track select-none text-[#4F4D47]">
        <div className="flex w-max animate-marquee-left">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="flex items-center gap-6 px-6 text-xs sm:text-[13px] font-medium whitespace-nowrap"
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
