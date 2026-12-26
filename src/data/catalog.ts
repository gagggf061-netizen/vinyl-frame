import type { CSSProperties } from 'react';
import { Artist, FrameProduct, Playlist, Song } from '../types';

export const BLUE_VINYL_DISC_URL = '/assets/aistudio/1000101726_1_c666_657718a1.jpg';
// Measured center blue label circle inside the attached 1024x1024 vinyl image
export const VINYL_LABEL_CIRCLE = { cx: 49.27, cy: 50.34, diameter: 48.6 };

export function buildWaveform(seed: number, bars = 46): number[] {
  const result: number[] = [];
  for (let i = 0; i < bars; i++) {
    const x = i * 0.43 + seed * 1.7;
    const wave =
      Math.abs(Math.sin(x) * 0.52 + Math.cos(x * 2.13 + seed) * 0.31 + Math.sin(x * 0.37) * 0.17);
    const envelope = 0.35 + 0.65 * Math.sin((i / (bars - 1)) * Math.PI);
    result.push(Math.max(0.14, Math.min(1, wave * envelope * 1.15)));
  }
  return result;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Fixed outer frame sizing shared by every disc count (6 / 9 / 12 / 16)
 * on the main page, song-choosing window, and order summary — matches the 16-disc frame.
 */
export const UNIFIED_FRAME_ASPECT_RATIO = '773 / 565';
export const UNIFIED_FRAME_ASPECT_CLASS = 'aspect-[773/565]';
export const UNIFIED_FRAME_OUTER_CLASS = 'w-full max-w-[732px] mx-auto';

/**
 * Computes the positioned inner-layer box inside an overflow-hidden fixed frame box
 * so the trimmed photo region [left..100-right] x [top..100-bottom] fills 100% of
 * the outer box while keeping photo, backing mask, and all disc slots in one shared
 * coordinate system (zero alignment drift).
 */
export function getFrameCroppedLayerStyle(frame: FrameProduct): CSSProperties {
  const { left, right, top, bottom } = frame.imageCrop;
  const visibleW = 100 - left - right;
  const visibleH = 100 - top - bottom;
  return {
    left: `${(-left / visibleW) * 100}%`,
    top: `${(-top / visibleH) * 100}%`,
    width: `${(100 / visibleW) * 100}%`,
    height: `${(100 / visibleH) * 100}%`,
  };
}

/**
 * Effective screen-space aspect ratio (w/h) of the shared inner layer so SVG mask
 * circle cutouts remain true circles matching CSS aspect-square disc overlays.
 */
export function getFrameEffectiveInnerAspect(frame: FrameProduct): { w: number; h: number } {
  const [rw, rh] = UNIFIED_FRAME_ASPECT_RATIO.split('/').map((s) => Number(s.trim()));
  const outerW = Number.isFinite(rw) && rw > 0 ? rw : 773;
  const outerH = Number.isFinite(rh) && rh > 0 ? rh : 565;
  const visibleW = 100 - frame.imageCrop.left - frame.imageCrop.right;
  const visibleH = 100 - frame.imageCrop.top - frame.imageCrop.bottom;
  return {
    w: outerW * (100 / visibleW),
    h: outerH * (100 / visibleH),
  };
}

export const FRAME_PRODUCTS: FrameProduct[] = [
  {
    id: 'frame-blue-6',
    name: '6 дисктэй жааз',
    shortName: '6 дисктэй',
    discCount: 6,
    imageUrl: '/assets/aistudio/frame-blue-6discs-tight_45a59c6f.jpg',
    aspectRatioCss: UNIFIED_FRAME_ASPECT_RATIO,
    // 737x543 baked-in white border (L=3-4px, R=4px, T=5-6px, B=6-8px); crop L=6, R=6, T=8, B=9
    imageCrop: { left: 0.814, right: 0.814, top: 1.473, bottom: 1.657 },
    innerMatte: { left: 5.56, top: 7.18, right: 5.29, bottom: 7.55 },
    bigDisc: { cx: 26.12, cy: 50.0, width: 33.24 },
    smallDiscs: [
      { cx: 61.06, cy: 21.27, width: 18.72 },
      { cx: 83.18, cy: 21.09, width: 18.72 },
      { cx: 61.06, cy: 50.0, width: 18.72 },
      { cx: 83.18, cy: 50.0, width: 18.72 },
      { cx: 60.99, cy: 78.82, width: 18.59 },
      { cx: 83.11, cy: 78.91, width: 18.59 },
    ],
    subtitle: 'Хэвтээ байрлал · 1 том цэнхэр шошготой винил + 6 жижиг NFC диск',
    description:
      'Зүүн талдаа цэнхэр шошготой гол винил пянз, баруун талдаа 6 ширхэг жижиг NFC дисктэй хар хүрээтэй хэвтээ жааз.',
    layoutHint: '2 × 3 байрлал',
    features: [
      '6 ширхэг NFC жижиг диск',
      '1 ширхэг цэнхэр шошготой гол винил',
      'Хар хүрээтэй хэвтээ жааз',
    ],
    gridCols: 2,
    aspectClass: UNIFIED_FRAME_ASPECT_CLASS,
  },
  {
    id: 'frame-blue-9',
    name: '9 дисктэй жааз',
    shortName: '9 дисктэй',
    discCount: 9,
    imageUrl: '/assets/aistudio/frame-9-tight.jpg',
    aspectRatioCss: UNIFIED_FRAME_ASPECT_RATIO,
    // 908x654 bright edge (L=1-4px, R=0-1px, T=1px, B=0px); crop L=4, R=1, T=2, B=0
    imageCrop: { left: 0.441, right: 0.11, top: 0.306, bottom: 0 },
    innerMatte: { left: 5.07, top: 7.03, right: 4.63, bottom: 5.96 },
    bigDisc: { cx: 22.47, cy: 51.83, width: 33.48 },
    smallDiscs: [
      { cx: 48.46, cy: 22.63, width: 17.62 },
      { cx: 67.18, cy: 22.78, width: 17.62 },
      { cx: 86.34, cy: 22.78, width: 16.74 },
      { cx: 48.35, cy: 51.68, width: 17.4 },
      { cx: 67.18, cy: 51.83, width: 17.62 },
      { cx: 86.23, cy: 51.83, width: 16.96 },
      { cx: 48.35, cy: 78.9, width: 17.4 },
      { cx: 66.96, cy: 79.05, width: 17.62 },
      { cx: 86.23, cy: 79.05, width: 16.96 },
    ],
    subtitle: 'Хэвтээ байрлал · 1 том цэнхэр шошготой винил + 9 жижиг NFC диск',
    description:
      'Зүүн талдаа цэнхэр шошготой гол винил пянз, баруун талдаа 3×3 байрлалтай 9 жижиг NFC дисктэй жааз.',
    layoutHint: '3 × 3 байрлал',
    features: [
      '9 ширхэг NFC жижиг диск',
      '1 ширхэг цэнхэр шошготой гол винил',
      'Хар хүрээтэй хэвтээ жааз',
    ],
    gridCols: 3,
    aspectClass: UNIFIED_FRAME_ASPECT_CLASS,
  },
  {
    id: 'frame-blue-12',
    name: '12 дисктэй жааз',
    shortName: '12 дисктэй',
    discCount: 12,
    imageUrl: '/assets/aistudio/frame-12-tight.jpg',
    aspectRatioCss: UNIFIED_FRAME_ASPECT_RATIO,
    // 772x564 slight light bevel (L=1px, T=1px, R=0px, B=0px); crop L=2, R=0, T=2, B=0
    imageCrop: { left: 0.259, right: 0, top: 0.355, bottom: 0 },
    innerMatte: { left: 3.63, top: 5.5, right: 3.24, bottom: 4.43 },
    bigDisc: { cx: 25.49, cy: 49.91, width: 32.09 },
    smallDiscs: [
      { cx: 53.56, cy: 17.87, width: 14.23 },
      { cx: 70.38, cy: 17.87, width: 14.23 },
      { cx: 87.19, cy: 17.87, width: 13.71 },
      { cx: 53.56, cy: 39.82, width: 14.23 },
      { cx: 70.38, cy: 39.82, width: 14.23 },
      { cx: 87.19, cy: 39.82, width: 13.71 },
      { cx: 53.56, cy: 61.41, width: 14.23 },
      { cx: 70.38, cy: 61.41, width: 14.23 },
      { cx: 87.06, cy: 61.41, width: 13.97 },
      { cx: 53.56, cy: 82.47, width: 14.23 },
      { cx: 70.64, cy: 82.47, width: 14.23 },
      { cx: 87.19, cy: 82.47, width: 13.71 },
    ],
    subtitle: 'Хэвтээ байрлал · 1 том цэнхэр шошготой винил + 12 жижиг NFC диск',
    description:
      'Зүүн талдаа цэнхэр шошготой гол винил пянз, баруун талдаа 3×4 байрлалтай 12 жижиг NFC дисктэй жааз.',
    layoutHint: '3 × 4 байрлал',
    features: [
      '12 ширхэг NFC жижиг диск',
      '1 ширхэг цэнхэр шошготой гол винил',
      'Хар хүрээтэй хэвтээ жааз',
    ],
    gridCols: 3,
    aspectClass: UNIFIED_FRAME_ASPECT_CLASS,
  },
  {
    id: 'frame-blue-16',
    name: '16 дисктэй жааз',
    shortName: '16 дисктэй',
    discCount: 16,
    imageUrl: '/assets/aistudio/frame-16-tight.jpg',
    aspectRatioCss: UNIFIED_FRAME_ASPECT_RATIO,
    // 772x564 slight light bevel (L=1px, T=1px, R=0px, B=0px); crop L=2, R=0, T=2, B=0
    imageCrop: { left: 0.259, right: 0, top: 0.355, bottom: 0 },
    innerMatte: { left: 3.63, top: 5.32, right: 3.24, bottom: 4.43 },
    bigDisc: { cx: 24.83, cy: 29.2, width: 24.06 },
    smallDiscs: [
      { cx: 55.11, cy: 17.7, width: 13.71 },
      { cx: 71.54, cy: 17.7, width: 13.97 },
      { cx: 87.58, cy: 17.7, width: 12.93 },
      { cx: 55.11, cy: 39.65, width: 13.71 },
      { cx: 71.54, cy: 39.65, width: 13.97 },
      { cx: 87.58, cy: 39.65, width: 12.93 },
      { cx: 14.49, cy: 61.06, width: 14.23 },
      { cx: 34.8, cy: 61.06, width: 13.97 },
      { cx: 54.98, cy: 61.24, width: 13.97 },
      { cx: 71.54, cy: 61.06, width: 13.97 },
      { cx: 87.58, cy: 61.06, width: 12.93 },
      { cx: 14.36, cy: 82.47, width: 13.97 },
      { cx: 34.8, cy: 82.47, width: 13.97 },
      { cx: 54.98, cy: 82.47, width: 13.97 },
      { cx: 71.54, cy: 82.3, width: 13.97 },
      { cx: 87.58, cy: 82.3, width: 12.93 },
    ],
    subtitle: 'Хэвтээ байрлал · 1 том цэнхэр шошготой винил + 16 жижиг NFC диск',
    description:
      'Зүүн дээд талдаа цэнхэр шошготой гол винил пянз, нийт 16 жижиг NFC дисктэй хамгийн том цуглуулгын жааз.',
    layoutHint: '16 дискний байрлал',
    features: [
      '16 ширхэг NFC жижиг диск',
      '1 ширхэг цэнхэр шошготой гол винил',
      'Хар хүрээтэй хэвтээ жааз',
    ],
    gridCols: 5,
    aspectClass: UNIFIED_FRAME_ASPECT_CLASS,
  },
];

export const PRIMARY_FRAME: FrameProduct = FRAME_PRODUCTS[0];

// Demo catalog entries are 30-second silent demos.
// Real audio plays when users upload MP3 files or connect Spotify via PKCE.
export const MONGOLIAN_SONGS: Song[] = [
  {
    id: 'mn-01',
    title: 'Үүлэн үст',
    artist: 'Никитон',
    album: 'Ялдам',
    durationSec: 30,
    year: '1999',
    genre: 'Рок баллад',
    source: 'demo',
    sleeveBg: '#1E2530',
    sleeveAccent: '#C99B63',
    sleeveText: '#F2EFE9',
    seed: 1,
    waveform: buildWaveform(1),
  },
  {
    id: 'mn-02',
    title: 'Yuve Yuve Yu',
    artist: 'The HU',
    album: 'The Gereg',
    durationSec: 30,
    year: '2019',
    genre: 'Фолк рок',
    source: 'demo',
    sleeveBg: '#2B1615',
    sleeveAccent: '#C84336',
    sleeveText: '#F5EEE6',
    seed: 2,
    waveform: buildWaveform(2),
  },
  {
    id: 'mn-03',
    title: 'Улаанбаатарын үдэш',
    artist: 'Камертон',
    album: '18 нас',
    durationSec: 30,
    year: '1997',
    genre: 'Поп',
    source: 'demo',
    sleeveBg: '#1B3A4B',
    sleeveAccent: '#D8B47E',
    sleeveText: '#F2EFE9',
    seed: 3,
    waveform: buildWaveform(3),
  },
  {
    id: 'mn-04',
    title: 'Цэргийн бодол',
    artist: 'Хурд',
    album: 'Эх орон',
    durationSec: 30,
    year: '1998',
    genre: 'Рок',
    source: 'demo',
    sleeveBg: '#2D2A24',
    sleeveAccent: '#9E3328',
    sleeveText: '#F2EFE9',
    seed: 4,
    waveform: buildWaveform(4),
  },
  {
    id: 'mn-05',
    title: 'Wolf Totem',
    artist: 'The HU',
    album: 'The Gereg',
    durationSec: 30,
    year: '2019',
    genre: 'Фолк рок',
    source: 'demo',
    sleeveBg: '#181818',
    sleeveAccent: '#B3352D',
    sleeveText: '#EFEAE2',
    seed: 5,
    waveform: buildWaveform(5),
  },
  {
    id: 'mn-06',
    title: 'Маргаашийн нар',
    artist: 'Ука',
    album: 'Хөгжим',
    durationSec: 30,
    year: '2018',
    genre: 'Поп',
    source: 'demo',
    sleeveBg: '#8A3B1E',
    sleeveAccent: '#F0C987',
    sleeveText: '#FAF5ED',
    seed: 6,
    waveform: buildWaveform(6),
  },
  {
    id: 'mn-07',
    title: 'Чи надад дурлаасай',
    artist: 'Д.Болд',
    album: 'Хайрын хүч',
    durationSec: 30,
    year: '2011',
    genre: 'R&B / Поп',
    source: 'demo',
    sleeveBg: '#1C2E2B',
    sleeveAccent: '#D9AE8E',
    sleeveText: '#F2EFE9',
    seed: 7,
    waveform: buildWaveform(7),
  },
  {
    id: 'mn-08',
    title: 'Нандин учрал',
    artist: 'Т.Ариунаа',
    album: 'Дурлал шиг ас',
    durationSec: 30,
    year: '2004',
    genre: 'Поп баллад',
    source: 'demo',
    sleeveBg: '#4A1F28',
    sleeveAccent: '#E3B8A6',
    sleeveText: '#F9F3EF',
    seed: 8,
    waveform: buildWaveform(8),
  },
  {
    id: 'mn-09',
    title: 'Forever',
    artist: 'A-Sound',
    album: 'Release',
    durationSec: 30,
    year: '2008',
    genre: 'Инди рок',
    source: 'demo',
    sleeveBg: '#232B38',
    sleeveAccent: '#6B98C4',
    sleeveText: '#F2EFE9',
    seed: 9,
    waveform: buildWaveform(9),
  },
  {
    id: 'mn-10',
    title: 'Захиа',
    artist: 'The Lemons',
    album: 'Захиа',
    durationSec: 30,
    year: '2007',
    genre: 'Инди рок',
    source: 'demo',
    sleeveBg: '#912822',
    sleeveAccent: '#F2EFE9',
    sleeveText: '#F2EFE9',
    seed: 10,
    waveform: buildWaveform(10),
  },
  {
    id: 'mn-11',
    title: 'Амьдрал',
    artist: 'Vandebo',
    album: 'Шөнийн хот',
    durationSec: 30,
    year: '2020',
    genre: 'Хип хоп',
    source: 'demo',
    sleeveBg: '#161B26',
    sleeveAccent: '#4C7AB8',
    sleeveText: '#EEF2F7',
    seed: 11,
    waveform: buildWaveform(11),
  },
  {
    id: 'mn-12',
    title: 'Сэтгэлийн үг',
    artist: 'Б.Сарантуяа',
    album: 'Алтан цомог',
    durationSec: 30,
    year: '1996',
    genre: 'Поп сонгодог',
    source: 'demo',
    sleeveBg: '#3B2820',
    sleeveAccent: '#D4A366',
    sleeveText: '#F6EFE6',
    seed: 12,
    waveform: buildWaveform(12),
  },
  {
    id: 'mn-13',
    title: 'Аавдаа',
    artist: 'Хурд',
    album: 'Зүрхний дуу',
    durationSec: 30,
    year: '2000',
    genre: 'Рок баллад',
    source: 'demo',
    sleeveBg: '#252629',
    sleeveAccent: '#A68D6D',
    sleeveText: '#F2EFE9',
    seed: 13,
    waveform: buildWaveform(13),
  },
  {
    id: 'mn-14',
    title: 'Өөрийгөө хайрла',
    artist: 'Ука',
    album: 'Маргааш',
    durationSec: 30,
    year: '2021',
    genre: 'Поп',
    source: 'demo',
    sleeveBg: '#323A4A',
    sleeveAccent: '#E27A53',
    sleeveText: '#F6F2EB',
    seed: 14,
    waveform: buildWaveform(14),
  },
  {
    id: 'mn-15',
    title: '1000 жил',
    artist: 'A-Sound',
    album: '1000 жил',
    durationSec: 30,
    year: '2011',
    genre: 'Инди рок',
    source: 'demo',
    sleeveBg: '#1B2D3E',
    sleeveAccent: '#C9D6E3',
    sleeveText: '#F2EFE9',
    seed: 15,
    waveform: buildWaveform(15),
  },
  {
    id: 'mn-16',
    title: 'Утасны чинь дугаар',
    artist: 'Т.Ариунаа',
    album: 'Миний дуу',
    durationSec: 30,
    year: '2002',
    genre: 'Поп',
    source: 'demo',
    sleeveBg: '#5C221E',
    sleeveAccent: '#E5B283',
    sleeveText: '#F8F1E9',
    seed: 16,
    waveform: buildWaveform(16),
  },
  {
    id: 'mn-17',
    title: 'Зүрхний дуу',
    artist: 'Б.Сарантуяа',
    album: 'Алтан цомог',
    durationSec: 30,
    year: '1999',
    genre: 'Поп баллад',
    source: 'demo',
    sleeveBg: '#273832',
    sleeveAccent: '#DFBA88',
    sleeveText: '#F2EFE9',
    seed: 17,
    waveform: buildWaveform(17),
  },
  {
    id: 'mn-18',
    title: 'Улаанбаатар',
    artist: 'Mohanik',
    album: 'Улаанбаатар',
    durationSec: 30,
    year: '2015',
    genre: 'Инди рок',
    source: 'demo',
    sleeveBg: '#3A322C',
    sleeveAccent: '#B54434',
    sleeveText: '#F2EFE9',
    seed: 18,
    waveform: buildWaveform(18),
  },
  {
    id: 'mn-19',
    title: 'Чинийхээ нүдээр',
    artist: 'Камертон',
    album: 'Камертон',
    durationSec: 30,
    year: '2001',
    genre: 'Поп',
    source: 'demo',
    sleeveBg: '#1C2433',
    sleeveAccent: '#9FB3CC',
    sleeveText: '#F2EFE9',
    seed: 19,
    waveform: buildWaveform(19),
  },
  {
    id: 'mn-20',
    title: 'Хайрын хүч',
    artist: 'Д.Болд',
    album: 'Хайрын хүч',
    durationSec: 30,
    year: '2012',
    genre: 'R&B / Поп',
    source: 'demo',
    sleeveBg: '#2E2028',
    sleeveAccent: '#C98A75',
    sleeveText: '#F5EFEA',
    seed: 20,
    waveform: buildWaveform(20),
  },
];

export const MONGOLIAN_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-golden',
    title: 'Алтан үеийн хитүүд',
    description: '90-2000-аад оны сэтгэлд хоногшсон дуунууд',
    songIds: ['mn-01', 'mn-03', 'mn-04', 'mn-08', 'mn-12', 'mn-13', 'mn-16', 'mn-17', 'mn-19'],
    accentBg: '#2B1615',
    accentText: '#F2EFE9',
  },
  {
    id: 'pl-modern-rock',
    title: 'Монгол Рок & Инди',
    description: 'Хурд, The HU, A-Sound, The Lemons',
    songIds: ['mn-02', 'mn-04', 'mn-05', 'mn-09', 'mn-10', 'mn-15', 'mn-18'],
    accentBg: '#1E2530',
    accentText: '#F2EFE9',
  },
  {
    id: 'pl-ub-night',
    title: 'Улаанбаатарын үдэш',
    description: 'Шөнийн хотын уур амьсгалтай шилмэл цуглуулга',
    songIds: ['mn-03', 'mn-06', 'mn-07', 'mn-11', 'mn-14', 'mn-18', 'mn-20'],
    accentBg: '#1B3A4B',
    accentText: '#F2EFE9',
  },
  {
    id: 'pl-gift',
    title: 'Бэлгийн дуртай 6',
    description: 'Хайртай хүндээ зориулах хамгийн зөөлөн балладууд',
    songIds: ['mn-01', 'mn-03', 'mn-07', 'mn-08', 'mn-09', 'mn-12'],
    accentBg: '#912822',
    accentText: '#F2EFE9',
  },
];

export const MONGOLIAN_ARTISTS: Artist[] = [
  { id: 'ar-hu', name: 'The HU', genre: 'Фолк рок', accentBg: '#2B1615' },
  { id: 'ar-niciton', name: 'Никитон', genre: 'Рок баллад', accentBg: '#1E2530' },
  { id: 'ar-hurd', name: 'Хурд', genre: 'Рок', accentBg: '#2D2A24' },
  { id: 'ar-camerton', name: 'Камертон', genre: 'Поп', accentBg: '#1B3A4B' },
  { id: 'ar-bold', name: 'Д.Болд', genre: 'R&B / Поп', accentBg: '#1C2E2B' },
  { id: 'ar-uka', name: 'Ука', genre: 'Поп', accentBg: '#8A3B1E' },
  { id: 'ar-asound', name: 'A-Sound', genre: 'Инди рок', accentBg: '#232B38' },
  { id: 'ar-ariunaa', name: 'Т.Ариунаа', genre: 'Поп баллад', accentBg: '#4A1F28' },
  { id: 'ar-saraa', name: 'Б.Сарантуяа', genre: 'Поп сонгодог', accentBg: '#3B2820' },
  { id: 'ar-lemons', name: 'The Lemons', genre: 'Инди рок', accentBg: '#912822' },
  { id: 'ar-vandebo', name: 'Vandebo', genre: 'Хип хоп', accentBg: '#161B26' },
  { id: 'ar-mohanik', name: 'Mohanik', genre: 'Инди рок', accentBg: '#3A322C' },
];
