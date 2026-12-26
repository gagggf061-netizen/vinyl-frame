import { useEffect, useState } from 'react';
import { buildWaveform } from './catalog';
import type { Song } from '../types';

const OEMBED_CACHE_KEY = 'vinyl_frame_oembed_art_v1';
const OEMBED_ENDPOINT = 'https://open.spotify.com/oembed';

const BLUE_PALETTES: ReadonlyArray<{ bg: string; accent: string; text: string }> = [
  { bg: '#1D4ED8', accent: '#60A5FA', text: '#F8FBFF' },
  { bg: '#0369A1', accent: '#7DD3FC', text: '#F0F9FF' },
  { bg: '#1E40AF', accent: '#93C5FD', text: '#EFF6FF' },
  { bg: '#0284C7', accent: '#BAE6FD', text: '#F0F9FF' },
  { bg: '#2563EB', accent: '#BFDBFE', text: '#FFFFFF' },
  { bg: '#0F4C81', accent: '#7CC4FA', text: '#F2F8FF' },
  { bg: '#3B82F6', accent: '#DBEAFE', text: '#FFFFFF' },
  { bg: '#155E75', accent: '#67E8F9', text: '#ECFEFF' },
];

interface TrackSeed {
  title: string;
  artist: string;
  trackId: string;
  durationSec: number;
  genre: string;
}

export const GENRE_ORDER = ['Хип-хоп', 'Инди / Акустик', 'Поп', 'Уянгын'] as const;

const RAW_MONGOLIAN_TRACKS: readonly TrackSeed[] = [
  { title: 'бодлын гүнээс', artist: 'mxrningstar', trackId: '2I0tA3lgXUApfFRBud4SOj', durationSec: 212, genre: 'Уянгын' },
  { title: 'Night Sky', artist: 'mxrningstar', trackId: '4LzpofyLQRVlNqMKnjC6Kn', durationSec: 204, genre: 'Инди / Акустик' },
  { title: 'Gegee', artist: 'Sash., Vande', trackId: '6XY8g4B7j3SCUfjz1A0Xqw', durationSec: 196, genre: 'Поп' },
  { title: 'Nar Shig Jarga', artist: 'Davaidasha', trackId: '0crkqG8vwjfy0bydv4pI2C', durationSec: 188, genre: 'Инди / Акустик' },
  { title: 'How To Flex', artist: 'Ginjin, B Tamir', trackId: '2Je8VAnDBkAj3zsgCxQE5i', durationSec: 198, genre: 'Хип-хоп' },
  { title: 'Дахиад Би', artist: 'Davaidasha, Vande', trackId: '1WMp8xwOqzXGgB87l6wiB0', durationSec: 206, genre: 'Поп' },
  { title: 'Яг Чам Шиг', artist: 'Davaidasha', trackId: '1QpACw6lvVpG9ekzqq1ZAn', durationSec: 192, genre: 'Поп' },
  { title: 'Одоо - 2024 Remastered', artist: 'Lil Thug E', trackId: '4qBc8rRSKGvZW4ds7CrsfW', durationSec: 221, genre: 'Хип-хоп' },
  { title: 'Mart', artist: 'Vande, Bay', trackId: '478Pc4jow4snHpTn7mURFl', durationSec: 185, genre: 'Поп' },
  { title: 'P1', artist: 'Cili', trackId: '2FJva3TOapzpBYV6fDVHbf', durationSec: 174, genre: 'Хип-хоп' },
  { title: 'бадамлянхуа', artist: 'mxrningstar', trackId: '5PDqAZFpTN25d37RN512rJ', durationSec: 218, genre: 'Уянгын' },
  { title: 'хүн', artist: 'mxrningstar, Céline Dessberg', trackId: '6518YVoMzBL8vIQ9etiR5F', durationSec: 226, genre: 'Уянгын' },
  { title: 'Baigaliin', artist: 'Davaidasha, Fruitybaachka', trackId: '6YYtRfCy393O2mJ6WBTT18', durationSec: 201, genre: 'Инди / Акустик' },
  { title: 'Хувь Заяа', artist: 'Ginjin, Ice Top Boogii', trackId: '2jtfXeWr1KdnoSXQR1oZhB', durationSec: 234, genre: 'Хип-хоп' },
  { title: 'End', artist: 'Davaidasha, NMN', trackId: '46GmzoImON8qnIqejmiU2T', durationSec: 195, genre: 'Уянгын' },
  { title: 'Goolingoo', artist: 'NENE, Altanjargal', trackId: '4yfNOoKazFct78jAvJQ0wb', durationSec: 209, genre: 'Поп' },
  { title: 'Leomini', artist: 'Becca', trackId: '0tmc3JnXhprcjiBbE0suew', durationSec: 183, genre: 'Поп' },
  { title: 'Namaig Too', artist: 'Vandebo', trackId: '21crnmJwEp5Velcvsw5G9d', durationSec: 194, genre: 'Хип-хоп' },
  { title: 'Side Effects', artist: 'mxrningstar, The C', trackId: '0jKTbOov1m89CX7IxmS6Qo', durationSec: 215, genre: 'Инди / Акустик' },
  { title: 'үүрнээсээ чи', artist: 'mxrningstar', trackId: '6LXHKat5XdCtUJDEl9QUUk', durationSec: 207, genre: 'Уянгын' },
  { title: 'Үүлэн Цоорхойн Нар', artist: 'Rokit Bay, Хонх', trackId: '412LYLZx40h9yKlIXB6qtl', durationSec: 242, genre: 'Хип-хоп' },
  { title: 'Soul Mantra', artist: 'Magnet Brain', trackId: '2rpPi490RvgnVHPRPE9vac', durationSec: 229, genre: 'Инди / Акустик' },
  { title: 'Hairtai Busgui', artist: '168, Cili', trackId: '7aotORmkWsEMyEuN4MZDXe', durationSec: 191, genre: 'Хип-хоп' },
  { title: 'Sahilga Sul', artist: 'Rokit Bay', trackId: '0pOMgXNwTL6B28cc1BW88o', durationSec: 216, genre: 'Хип-хоп' },
  { title: 'Харанхуйл', artist: 'mxrningstar', trackId: '1w6k87SOqYyAUcEBlOnXPc', durationSec: 205, genre: 'Инди / Акустик' },
  { title: 'Evderhii Hun', artist: 'Rokit Bay, Uyanga', trackId: '00XFqNGAuPBb8OYHtGnfHG', durationSec: 238, genre: 'Хип-хоп' },
  { title: 'Тэнгри: Жүрээм', artist: 'ThunderZ', trackId: '6DpvxDE0ROwmooWhm16XYO', durationSec: 219, genre: 'Хип-хоп' },
];

export const MONGOLIAN_TRACKS: Song[] = RAW_MONGOLIAN_TRACKS.map((track, idx) => {
  const palette = BLUE_PALETTES[idx % BLUE_PALETTES.length];
  const seed = idx + 11;
  return {
    id: `mn-track-${track.trackId}`,
    title: track.title,
    artist: track.artist,
    durationSec: track.durationSec,
    year: '2025',
    genre: track.genre,
    source: 'spotify',
    spotifyTrackId: track.trackId,
    spotifyUrl: `https://open.spotify.com/track/${track.trackId}`,
    sleeveBg: palette.bg,
    sleeveAccent: palette.accent,
    sleeveText: palette.text,
    seed,
    waveform: buildWaveform(seed, 36),
  };
});

export function buildTrackEmbedUrl(trackId: string): string {
  return `https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator&theme=0`;
}

// Memory + localStorage cache for runtime oEmbed thumbnail URLs
const artworkCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();
let storageHydrated = false;

function hydrateArtworkCache(): void {
  if (storageHydrated || typeof window === 'undefined') return;
  storageHydrated = true;
  try {
    const raw = localStorage.getItem(OEMBED_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    Object.entries(parsed as Record<string, unknown>).forEach(([id, url]) => {
      if (typeof url === 'string' && url.startsWith('https://')) {
        artworkCache.set(id, url);
      }
    });
  } catch {
    // Ignore storage read errors
  }
}

let saveTimer: number | null = null;
function scheduleSaveCache(): void {
  if (typeof window === 'undefined') return;
  if (saveTimer !== null) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    try {
      const obj: Record<string, string> = {};
      artworkCache.forEach((url, id) => {
        obj[id] = url;
      });
      localStorage.setItem(OEMBED_CACHE_KEY, JSON.stringify(obj));
    } catch {
      // Ignore quota errors
    }
  }, 400);
}

export function getCachedTrackArtwork(trackId?: string): string | undefined {
  if (!trackId) return undefined;
  hydrateArtworkCache();
  return artworkCache.get(trackId);
}

export async function fetchTrackArtwork(trackId: string): Promise<string | null> {
  if (!trackId) return null;
  hydrateArtworkCache();
  const cached = artworkCache.get(trackId);
  if (cached) return cached;

  const existing = inFlightRequests.get(trackId);
  if (existing) return existing;

  const trackUrl = `https://open.spotify.com/track/${encodeURIComponent(trackId)}`;
  const promise = fetch(`${OEMBED_ENDPOINT}?url=${encodeURIComponent(trackUrl)}`, {
    method: 'GET',
    mode: 'cors',
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as { thumbnail_url?: unknown };
      const thumb = typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null;
      if (thumb && thumb.startsWith('https://')) {
        artworkCache.set(trackId, thumb);
        scheduleSaveCache();
        return thumb;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRequests.delete(trackId);
    });

  inFlightRequests.set(trackId, promise);
  return promise;
}

/**
 * Fetches oEmbed album artwork lazily with limited concurrency and caches results
 * in memory + localStorage. Returns a map of trackId -> thumbnail_url.
 */
export function useTrackArtworks(songs: readonly Song[]): Record<string, string> {
  const [artMap, setArtMap] = useState<Record<string, string>>(() => {
    hydrateArtworkCache();
    const initial: Record<string, string> = {};
    artworkCache.forEach((url, id) => {
      initial[id] = url;
    });
    return initial;
  });

  useEffect(() => {
    hydrateArtworkCache();
    let cancelled = false;
    const missing = songs
      .map((s) => s.spotifyTrackId)
      .filter((id): id is string => Boolean(id && !artworkCache.has(id)));

    if (!missing.length) return;

    const uniqueMissing = Array.from(new Set(missing));
    const concurrency = 4;
    let cursor = 0;

    const runWorker = async () => {
      while (!cancelled && cursor < uniqueMissing.length) {
        const idx = cursor;
        cursor += 1;
        const id = uniqueMissing[idx];
        const url = await fetchTrackArtwork(id);
        if (!cancelled && url) {
          setArtMap((prev) => (prev[id] === url ? prev : { ...prev, [id]: url }));
        }
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, uniqueMissing.length) }, () =>
      runWorker()
    );
    void Promise.all(workers);

    return () => {
      cancelled = true;
    };
  }, [songs]);

  return artMap;
}
