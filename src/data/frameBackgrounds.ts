import type { CSSProperties } from 'react';
import type { FrameBackgroundState } from '../types';

export interface FrameBackgroundPreset {
  id: string;
  label: string;
  style: CSSProperties;
}

export const DEFAULT_FRAME_BACKGROUND: FrameBackgroundState = {
  presetId: 'white',
  customImageUrl: null,
};

export const FRAME_BACKGROUND_PRESETS: FrameBackgroundPreset[] = [
  {
    id: 'white',
    label: 'Цагаан',
    style: { backgroundColor: '#FFFFFF' },
  },
  {
    id: 'cream',
    label: 'Зөөлөн крем',
    style: { backgroundColor: '#F5EDE0' },
  },
  {
    id: 'blush',
    label: 'Ягаан туяа',
    style: { backgroundColor: '#F6E1E6' },
  },
  {
    id: 'sky',
    label: 'Цэнхэр тэнгэр',
    style: { backgroundColor: '#DCECF9' },
  },
  {
    id: 'sage',
    label: 'Зөөлөн ногоон',
    style: { backgroundColor: '#E1ECE2' },
  },
  {
    id: 'lavender',
    label: 'Лаванда',
    style: { backgroundColor: '#E9E2F5' },
  },
  {
    id: 'sunset',
    label: 'Нар жаргах',
    style: {
      background: 'linear-gradient(135deg, #FCE4CC 0%, #F4C3C4 52%, #DDD2F0 100%)',
    },
  },
  {
    id: 'ocean',
    label: 'Далайн өнгө',
    style: {
      background: 'linear-gradient(135deg, #D9EEFB 0%, #B4D7F1 50%, #D9E2F8 100%)',
    },
  },
  {
    id: 'dots',
    label: 'Жижиг цэгтэй',
    style: {
      backgroundColor: '#FAF6F0',
      backgroundImage: 'radial-gradient(rgba(145, 40, 34, 0.16) 1.4px, transparent 1.4px)',
      backgroundSize: '14px 14px',
    },
  },
  {
    id: 'stripes',
    label: 'Нарийн зураас',
    style: {
      backgroundColor: '#F3F0EA',
      backgroundImage:
        'repeating-linear-gradient(-45deg, rgba(20, 20, 19, 0.05) 0px, rgba(20, 20, 19, 0.05) 2px, transparent 2px, transparent 11px)',
    },
  },
];

export function isWhiteBackground(bg: FrameBackgroundState): boolean {
  return bg.presetId === 'white' && !bg.customImageUrl;
}

export function getFrameBackgroundPreset(presetId: string): FrameBackgroundPreset {
  return (
    FRAME_BACKGROUND_PRESETS.find((p) => p.id === presetId) ||
    FRAME_BACKGROUND_PRESETS[0]
  );
}

export function getFrameBackgroundLabel(bg: FrameBackgroundState): string {
  if (bg.presetId === 'custom' && bg.customImageUrl) {
    return 'Өөрийн зураг';
  }
  return getFrameBackgroundPreset(bg.presetId).label;
}

export function clampBackingScale(scale: number | undefined): number {
  if (typeof scale !== 'number' || !Number.isFinite(scale)) return 1;
  return Math.max(1, Math.min(3, Number(scale.toFixed(3))));
}

export function clampBackingOffset(offset: number | undefined, scale: number): number {
  const safeScale = clampBackingScale(scale);
  const maxOffset = Math.max(0, (safeScale - 1) * 50);
  if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0;
  return Math.max(-maxOffset, Math.min(maxOffset, Number(offset.toFixed(2))));
}

export function getCustomBackingTransformStyle(bg: FrameBackgroundState): CSSProperties {
  const scale = clampBackingScale(bg.customImageScale);
  const x = clampBackingOffset(bg.customImageOffsetX, scale);
  const y = clampBackingOffset(bg.customImageOffsetY, scale);
  return {
    transform: `translate3d(${x}%, ${y}%, 0) scale(${scale})`,
    transformOrigin: 'center center',
  };
}

export function getFrameBackgroundStyle(bg: FrameBackgroundState): CSSProperties {
  if (bg.presetId === 'custom' && bg.customImageUrl) {
    return {
      backgroundImage: `url("${bg.customImageUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }
  return getFrameBackgroundPreset(bg.presetId).style;
}

export function sanitizeFrameBackground(value: unknown): FrameBackgroundState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return DEFAULT_FRAME_BACKGROUND;
  }
  const raw = value as Partial<FrameBackgroundState>;
  const customImageUrl =
    typeof raw.customImageUrl === 'string' &&
    raw.customImageUrl.length > 0 &&
    !raw.customImageUrl.startsWith('blob:')
      ? raw.customImageUrl
      : null;

  const customImageScale = clampBackingScale(raw.customImageScale);
  const customImageOffsetX = clampBackingOffset(raw.customImageOffsetX, customImageScale);
  const customImageOffsetY = clampBackingOffset(raw.customImageOffsetY, customImageScale);

  const meta = {
    ...(typeof raw.customImageFileName === 'string' && raw.customImageFileName.trim()
      ? { customImageFileName: raw.customImageFileName.trim() }
      : {}),
    ...(typeof raw.customImageFileType === 'string' && raw.customImageFileType.trim()
      ? { customImageFileType: raw.customImageFileType.trim() }
      : {}),
    ...(typeof raw.customImageFileSize === 'number' &&
    Number.isFinite(raw.customImageFileSize) &&
    raw.customImageFileSize >= 0
      ? { customImageFileSize: raw.customImageFileSize }
      : {}),
    customImageScale,
    customImageOffsetX,
    customImageOffsetY,
  };

  if (raw.presetId === 'custom' && customImageUrl) {
    return { presetId: 'custom', customImageUrl, ...meta };
  }
  if (
    typeof raw.presetId === 'string' &&
    FRAME_BACKGROUND_PRESETS.some((p) => p.id === raw.presetId)
  ) {
    return { presetId: raw.presetId, customImageUrl, ...meta };
  }
  return { presetId: 'white', customImageUrl, ...meta };
}
