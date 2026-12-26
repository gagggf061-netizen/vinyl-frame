import { useEffect, useState } from 'react';
import { buildWaveform } from './catalog';
import top100Data from './mongolianTop100.generated.json';
import youtubeData from './youtubeTracks.generated.json';
import type { Song } from '../types';

interface YouTubeTrackMeta {
  youtubeId: string;
  youtubeTitle: string;
  youtubeChannel: string;
  youtubeDurationSec: number;
  matchQuality: 'official' | 'topic' | 'other';
  fallbackIds?: string[];
}

const youtubeBySpotifyId = youtubeData.tracksBySpotifyId as Record<
  string,
  YouTubeTrackMeta | undefined
>;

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

export const GENRE_ORDER = ['Хип-хоп', 'Инди / Акустик', 'Поп', 'Уянгын'] as const;

export const SPOTIFY_PLAYLIST_URL = top100Data.playlistUrl;
export const SPOTIFY_PLAYLIST_NAME = top100Data.playlistName;

/**
 * All verified tracks from Spotify playlist "Top 100 tracks of Mongolia - 2025"
 * merged with verified full-song YouTube IDs & fallback candidates for uninterrupted
 * full-length playback (Spotify IDs/links are preserved for orders and artwork).
 */
export const MONGOLIAN_TRACKS: Song[] = top100Data.tracks.map((track, idx) => {
  const palette = BLUE_PALETTES[idx % BLUE_PALETTES.length];
  const seed = idx + 11;
  const yt = youtubeBySpotifyId[track.trackId];
  return {
    id: `mn-track-${track.trackId}`,
    title: track.title,
    artist: track.artist,
    durationSec: yt?.youtubeDurationSec || track.durationSec,
    year: '2025',
    genre: track.genre,
    source: 'spotify',
    spotifyTrackId: track.trackId,
    spotifyUrl: `https://open.spotify.com/track/${track.trackId}`,
    ...(yt?.youtubeId
      ? {
          youtubeId: yt.youtubeId,
          youtubeUrl: `https://www.youtube.com/watch?v=${yt.youtubeId}`,
          youtubeFallbackIds: yt.fallbackIds || [],
          youtubeTitle: yt.youtubeTitle,
          youtubeChannel: yt.youtubeChannel,
          youtubeMatchQuality: yt.matchQuality,
        }
      : {}),
    artworkUrl: track.artworkUrl,
    artworkUrlLarge: track.artworkUrlLarge || track.artworkUrl,
    sleeveBg: palette.bg,
    sleeveAccent: palette.accent,
    sleeveText: palette.text,
    seed,
    waveform: buildWaveform(seed, 36),
  };
});

/** Computed dynamically from the loaded catalog (never hardcoded). */
export const CATALOG_TOTAL_COUNT = MONGOLIAN_TRACKS.length;

/** Featured top subset shown in the entry hero 3D coverflow carousel. */
export const HERO_FEATURED_COUNT = Math.min(12, MONGOLIAN_TRACKS.length);
export const HERO_FEATURED_TRACKS: readonly Song[] = MONGOLIAN_TRACKS.slice(
  0,
  HERO_FEATURED_COUNT
);

/**
 * Unicode-safe normalization for searching Cyrillic and Latin titles/artists.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase();
}

export function matchesSongQuery(song: Song, rawOrNormalizedQuery: string): boolean {
  const q = normalizeSearchText(rawOrNormalizedQuery);
  if (!q) return true;
  return (
    normalizeSearchText(song.title).includes(q) ||
    normalizeSearchText(song.artist).includes(q) ||
    normalizeSearchText(song.genre).includes(q)
  );
}

export function buildTrackEmbedUrl(trackId: string): string {
  return `https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator&theme=0`;
}

// Memory + localStorage cache for runtime oEmbed thumbnail URLs (fallback only)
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
 * Fallback runtime oEmbed artwork fetcher for any track missing a static artworkUrl.
 * For the verified top-100 catalog, all 100 entries already carry artworkUrl & artworkUrlLarge
 * so zero runtime requests fire on load.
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
      .filter((s) => s.spotifyTrackId && !s.artworkUrl && !artworkCache.has(s.spotifyTrackId))
      .map((s) => s.spotifyTrackId as string);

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
