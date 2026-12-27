import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useGlobalPlayer } from './GlobalPlayerContext';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ArtworkThemeTokens {
  songId: string;
  isLight: boolean;
  luminance: number;
  dominantRgb: RgbColor;
  accentRgb: RgbColor;
  pageBg: string;
  gradientCss: string;
  veilCss: string;
  cssVars: React.CSSProperties;
}

export interface ArtworkBackdropLayer {
  key: string;
  songId: string;
  artUrl: string | undefined;
  blurredArtUrl: string | undefined;
  theme: ArtworkThemeTokens;
}

interface ArtworkThemeContextValue {
  theme: ArtworkThemeTokens;
  activeLayer: ArtworkBackdropLayer;
  previousLayer: ArtworkBackdropLayer | null;
}

const DEFAULT_RGB: RgbColor = { r: 28, g: 36, b: 56 };
const DEFAULT_ACCENT_RGB: RgbColor = { r: 72, g: 98, b: 148 };

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbString({ r, g, b }: RgbColor, alpha?: number): string {
  if (typeof alpha === 'number') {
    return `rgba(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)}, ${alpha})`;
  }
  return `rgb(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)})`;
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: clampByte(a.r + (b.r - a.r) * t),
    g: clampByte(a.g + (b.g - a.g) * t),
    b: clampByte(a.b + (b.b - a.b) * t),
  };
}

function hexToRgb(hex: string | undefined, fallback: RgbColor): RgbColor {
  if (!hex) return fallback;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return fallback;
  return { r, g, b };
}

function perceptualLuminance({ r, g, b }: RgbColor): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function rgbSaturation({ r, g, b }: RgbColor): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0) return 0;
  return (max - min) / max;
}

function colorDistance(a: RgbColor, b: RgbColor): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

interface ExtractedPalette {
  dominant: RgbColor;
  accent: RgbColor;
  luminance: number;
  blurredArtUrl?: string;
}

/**
 * Produces a tiny pre-blurred image (48x48 -> 24x24 -> 16x16 -> 48x48) once per
 * song change so the fixed backdrop scales up smoothly via GPU without running
 * an expensive live 58px CSS blur filter on every frame across all browsers.
 */
function createPreblurredDataUrl(img: HTMLImageElement): string | undefined {
  try {
    const c1 = document.createElement('canvas');
    c1.width = 48;
    c1.height = 48;
    const ctx1 = c1.getContext('2d');
    if (!ctx1) return undefined;
    ctx1.imageSmoothingEnabled = true;
    ctx1.imageSmoothingQuality = 'high';
    ctx1.drawImage(img, 0, 0, 48, 48);

    const c2 = document.createElement('canvas');
    c2.width = 18;
    c2.height = 18;
    const ctx2 = c2.getContext('2d');
    if (!ctx2) return undefined;
    ctx2.imageSmoothingEnabled = true;
    ctx2.imageSmoothingQuality = 'high';
    ctx2.drawImage(c1, 0, 0, 18, 18);

    const out = document.createElement('canvas');
    out.width = 64;
    out.height = 64;
    const outCtx = out.getContext('2d');
    if (!outCtx) return undefined;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    // Mild saturation boost baked in once so CSS filter is completely omitted
    if ('filter' in outCtx) {
      outCtx.filter = 'blur(3.2px) saturate(1.32)';
    }
    outCtx.drawImage(c2, -6, -6, 76, 76);

    return out.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

function extractPaletteFromImage(img: HTMLImageElement): ExtractedPalette | null {
  try {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;

    // 32-step quantized color buckets for dominant & secondary accent colors
    const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      sumR += r;
      sumG += g;
      sumB += b;
      count += 1;

      const br = Math.floor(r / 32) * 32 + 16;
      const bg = Math.floor(g / 32) * 32 + 16;
      const bb = Math.floor(b / 32) * 32 + 16;
      const key = `${br},${bg},${bb}`;

      const sat = rgbSaturation({ r, g, b });
      const lum = perceptualLuminance({ r, g, b });
      // Give moderate preference to non-extreme, colorful tones for gradient richness
      const vibrancyBoost = lum > 0.08 && lum < 0.92 ? 1 + sat * 1.45 : 0.65;

      const existing = buckets.get(key);
      if (existing) {
        existing.r += r * vibrancyBoost;
        existing.g += g * vibrancyBoost;
        existing.b += b * vibrancyBoost;
        existing.weight += vibrancyBoost;
      } else {
        buckets.set(key, {
          r: r * vibrancyBoost,
          g: g * vibrancyBoost,
          b: b * vibrancyBoost,
          weight: vibrancyBoost,
        });
      }
    }

    if (count === 0) return null;

    const avgColor: RgbColor = {
      r: sumR / count,
      g: sumG / count,
      b: sumB / count,
    };
    const luminance = perceptualLuminance(avgColor);

    const ranked = Array.from(buckets.values())
      .map((entry) => ({
        color: {
          r: clampByte(entry.r / entry.weight),
          g: clampByte(entry.g / entry.weight),
          b: clampByte(entry.b / entry.weight),
        },
        weight: entry.weight,
      }))
      .sort((a, b) => b.weight - a.weight);

    const dominant = ranked[0]?.color || avgColor;
    let accent = ranked.find((item) => colorDistance(item.color, dominant) > 58)?.color;
    if (!accent) {
      accent = mixRgb(
        dominant,
        luminance > 0.56 ? { r: 255, g: 255, b: 255 } : { r: 120, g: 140, b: 190 },
        0.32
      );
    }

    const blurredArtUrl = createPreblurredDataUrl(img);
    return { dominant, accent, luminance, blurredArtUrl };
  } catch {
    return null;
  }
}

function buildThemeTokens(
  songId: string,
  dominant: RgbColor,
  accent: RgbColor,
  luminance: number
): ArtworkThemeTokens {
  const isLight = luminance > 0.56;

  // Base surface color derived directly from the artwork (never generic flat black or cream)
  const pageBgRgb = isLight
    ? mixRgb(dominant, { r: 248, g: 246, b: 242 }, 0.62)
    : mixRgb(dominant, { r: 10, g: 12, b: 18 }, 0.68);
  const deepAccentRgb = isLight
    ? mixRgb(accent, { r: 244, g: 241, b: 235 }, 0.45)
    : mixRgb(accent, { r: 14, g: 16, b: 24 }, 0.45);
  const pageBg = rgbString(pageBgRgb);

  const gradientCss = [
    `radial-gradient(ellipse 92% 72% at 18% 12%, ${rgbString(accent, isLight ? 0.58 : 0.62)} 0%, transparent 62%)`,
    `radial-gradient(ellipse 88% 76% at 84% 78%, ${rgbString(dominant, isLight ? 0.52 : 0.66)} 0%, transparent 68%)`,
    `linear-gradient(160deg, ${rgbString(deepAccentRgb)} 0%, ${pageBg} 55%, ${rgbString(mixRgb(pageBgRgb, dominant, 0.28))} 100%)`,
  ].join(', ');

  // Single continuous atmospheric veil ensuring readable contrast across the entire scroll height
  const veilCss = isLight
    ? `linear-gradient(180deg, rgba(247, 245, 241, 0.46) 0%, rgba(247, 245, 241, 0.56) 50%, rgba(247, 245, 241, 0.62) 100%)`
    : `linear-gradient(180deg, ${rgbString(pageBgRgb, 0.40)} 0%, ${rgbString(pageBgRgb, 0.52)} 55%, ${rgbString(pageBgRgb, 0.62)} 100%)`;

  const cssVars = (
    isLight
      ? {
          '--page-bg': pageBg,
          '--ink': '#141413',
          '--ink-soft': 'rgba(20, 20, 19, 0.78)',
          '--ink-muted': 'rgba(20, 20, 19, 0.60)',
          '--glass': 'rgba(255, 255, 255, 0.62)',
          '--glass-hover': 'rgba(255, 255, 255, 0.74)',
          '--glass-strong': 'rgba(255, 255, 255, 0.84)',
          '--glass-border': 'rgba(20, 20, 19, 0.14)',
          '--glass-border-strong': 'rgba(20, 20, 19, 0.78)',
          '--divider': 'rgba(20, 20, 19, 0.13)',
          '--accent-price': '#912822',
          '--accent-soft-bg': 'rgba(145, 40, 34, 0.12)',
          '--accent-soft-text': '#8B231D',
          '--chip-bg': 'rgba(20, 20, 19, 0.08)',
          '--chip-text': 'rgba(20, 20, 19, 0.80)',
          '--btn-secondary-bg': '#141413',
          '--btn-secondary-hover': '#2C2C2A',
          '--btn-secondary-text': '#F7F5F2',
          '--btn-active-bg': '#141413',
          '--btn-active-text': '#F7F5F2',
          '--mini-player-bg': 'rgba(252, 250, 247, 0.94)',
          '--mini-player-border': 'rgba(20, 20, 19, 0.12)',
          '--star-filled': '#C88719',
          '--star-empty': 'rgba(20, 20, 19, 0.22)',
          '--progress-track': 'rgba(20, 20, 19, 0.18)',
          '--progress-fill': '#141413',
          '--card-shadow': '0 10px 26px rgba(20, 20, 19, 0.08)',
          '--media-tint': 'rgba(20, 20, 19, 0.07)',
          '--menu-bg': 'rgba(250, 248, 244, 0.96)',
        }
      : {
          '--page-bg': pageBg,
          '--ink': '#F7F5F2',
          '--ink-soft': 'rgba(247, 245, 242, 0.82)',
          '--ink-muted': 'rgba(247, 245, 242, 0.62)',
          '--glass': 'rgba(255, 255, 255, 0.14)',
          '--glass-hover': 'rgba(255, 255, 255, 0.20)',
          '--glass-strong': 'rgba(255, 255, 255, 0.24)',
          '--glass-border': 'rgba(255, 255, 255, 0.19)',
          '--glass-border-strong': 'rgba(255, 255, 255, 0.78)',
          '--divider': 'rgba(255, 255, 255, 0.15)',
          '--accent-price': '#FFB09C',
          '--accent-soft-bg': 'rgba(255, 176, 156, 0.18)',
          '--accent-soft-text': '#FFD0C4',
          '--chip-bg': 'rgba(255, 255, 255, 0.14)',
          '--chip-text': 'rgba(247, 245, 242, 0.90)',
          '--btn-secondary-bg': 'rgba(255, 255, 255, 0.94)',
          '--btn-secondary-hover': '#FFFFFF',
          '--btn-secondary-text': '#141413',
          '--btn-active-bg': 'rgba(255, 255, 255, 0.94)',
          '--btn-active-text': '#141413',
          '--mini-player-bg': 'rgba(20, 22, 28, 0.92)',
          '--mini-player-border': 'rgba(255, 255, 255, 0.16)',
          '--star-filled': '#F6C256',
          '--star-empty': 'rgba(255, 255, 255, 0.26)',
          '--progress-track': 'rgba(255, 255, 255, 0.24)',
          '--progress-fill': '#F7F5F2',
          '--card-shadow': '0 10px 26px rgba(0, 0, 0, 0.24)',
          '--media-tint': 'rgba(255, 255, 255, 0.08)',
          '--menu-bg': 'rgba(18, 20, 26, 0.96)',
        }
  ) as React.CSSProperties;

  return {
    songId,
    isLight,
    luminance,
    dominantRgb: dominant,
    accentRgb: accent,
    pageBg,
    gradientCss,
    veilCss,
    cssVars,
  };
}

function buildFallbackTheme(
  songId: string,
  sleeveBg?: string,
  sleeveAccent?: string
): ArtworkThemeTokens {
  const dominant = hexToRgb(sleeveBg, DEFAULT_RGB);
  const accent = hexToRgb(sleeveAccent, DEFAULT_ACCENT_RGB);
  return buildThemeTokens(songId, dominant, accent, perceptualLuminance(dominant));
}

const ArtworkThemeContext = createContext<ArtworkThemeContextValue | null>(null);

export function ArtworkThemeProvider({ children }: { children: React.ReactNode }) {
  const { currentSong, currentArtworkUrl } = useGlobalPlayer();
  const transitionSeqRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);
  const sampleCacheRef = useRef<Map<string, ExtractedPalette>>(new Map());

  const initialLayer = useMemo<ArtworkBackdropLayer>(() => {
    const theme = buildFallbackTheme(
      currentSong.id,
      currentSong.sleeveBg,
      currentSong.sleeveAccent
    );
    return {
      key: `${currentSong.id}-0`,
      songId: currentSong.id,
      artUrl: currentArtworkUrl,
      blurredArtUrl: undefined,
      theme,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [activeLayer, setActiveLayer] = useState<ArtworkBackdropLayer>(initialLayer);
  const [previousLayer, setPreviousLayer] = useState<ArtworkBackdropLayer | null>(null);

  useEffect(() => {
    let cancelled = false;
    const targetSongId = currentSong.id;
    const targetArtUrl = currentArtworkUrl;
    const fallbackTheme = buildFallbackTheme(
      targetSongId,
      currentSong.sleeveBg,
      currentSong.sleeveAccent
    );

    const commitLayer = (
      nextTheme: ArtworkThemeTokens,
      resolvedArtUrl: string | undefined,
      blurredArtUrl?: string
    ) => {
      if (cancelled) return;
      transitionSeqRef.current += 1;
      const nextKey = `${targetSongId}-${transitionSeqRef.current}`;

      setActiveLayer((prev) => {
        if (prev.songId === targetSongId && prev.artUrl === resolvedArtUrl) {
          // Same song artwork updated with freshly sampled palette / pre-blurred image
          return {
            ...prev,
            blurredArtUrl: blurredArtUrl ?? prev.blurredArtUrl,
            theme: nextTheme,
          };
        }
        setPreviousLayer(prev);
        if (fadeTimerRef.current !== null) {
          window.clearTimeout(fadeTimerRef.current);
        }
        fadeTimerRef.current = window.setTimeout(() => {
          setPreviousLayer(null);
          fadeTimerRef.current = null;
        }, 1050);
        return {
          key: nextKey,
          songId: targetSongId,
          artUrl: resolvedArtUrl,
          blurredArtUrl,
          theme: nextTheme,
        };
      });
    };

    if (!targetArtUrl || typeof Image === 'undefined') {
      commitLayer(fallbackTheme, undefined, undefined);
      return () => {
        cancelled = true;
      };
    }

    const cached = sampleCacheRef.current.get(targetArtUrl);
    if (cached) {
      commitLayer(
        buildThemeTokens(targetSongId, cached.dominant, cached.accent, cached.luminance),
        targetArtUrl,
        cached.blurredArtUrl
      );
      return () => {
        cancelled = true;
      };
    }

    let settled = false;
    const settleOnce = (palette: ExtractedPalette | null, artOk: boolean) => {
      if (settled || cancelled) return;
      settled = true;
      if (palette) {
        sampleCacheRef.current.set(targetArtUrl, palette);
        commitLayer(
          buildThemeTokens(targetSongId, palette.dominant, palette.accent, palette.luminance),
          artOk ? targetArtUrl : undefined,
          palette.blurredArtUrl
        );
      } else {
        commitLayer(fallbackTheme, artOk ? targetArtUrl : undefined, undefined);
      }
    };

    // Wait briefly so the previous layer stays fully visible until the new artwork loads (no flash)
    const fallbackTimer = window.setTimeout(() => {
      settleOnce(null, true);
    }, 900);

    const sampleImg = new Image();
    sampleImg.crossOrigin = 'anonymous';
    sampleImg.decoding = 'async';
    sampleImg.onload = () => {
      window.clearTimeout(fallbackTimer);
      const palette = extractPaletteFromImage(sampleImg);
      settleOnce(palette, true);
    };
    sampleImg.onerror = () => {
      // Retry plain visual preload without crossOrigin in case CORS headers blocked anonymous fetch
      const visualImg = new Image();
      visualImg.onload = () => {
        window.clearTimeout(fallbackTimer);
        settleOnce(null, true);
      };
      visualImg.onerror = () => {
        window.clearTimeout(fallbackTimer);
        settleOnce(null, false);
      };
      visualImg.src = targetArtUrl;
    };
    sampleImg.src = targetArtUrl;

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [currentSong.id, currentSong.sleeveBg, currentSong.sleeveAccent, currentArtworkUrl]);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  const value = useMemo<ArtworkThemeContextValue>(
    () => ({
      theme: activeLayer.theme,
      activeLayer,
      previousLayer,
    }),
    [activeLayer, previousLayer]
  );

  return (
    <ArtworkThemeContext.Provider value={value}>
      {children}
    </ArtworkThemeContext.Provider>
  );
}

export function useArtworkTheme(): ArtworkThemeContextValue {
  const ctx = useContext(ArtworkThemeContext);
  if (!ctx) {
    throw new Error('useArtworkTheme must be used inside ArtworkThemeProvider');
  }
  return ctx;
}
