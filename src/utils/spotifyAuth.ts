import { Artist, Playlist, Song, SpotifySession } from '../types';
import { buildWaveform } from '../data/catalog';

export const SPOTIFY_SESSION_KEY = 'vinyl_frame_spotify_session_v1';
const VERIFIER_KEY = 'vinyl_frame_spotify_pkce_verifier';
const CLIENT_ID_KEY = 'vinyl_frame_spotify_client_id';
const STATE_KEY = 'vinyl_frame_spotify_oauth_state';

export const SPOTIFY_SCOPES =
  'user-read-recently-played user-top-read user-library-read playlist-read-private playlist-read-collaborative user-read-private';

export const PRODUCTION_REDIRECT_URI = 'https://vinyl-frame-eight.vercel.app/';

export function getRedirectUri(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function getSavedClientId(): string {
  try {
    return localStorage.getItem(CLIENT_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function saveClientId(clientId: string) {
  try {
    localStorage.setItem(CLIENT_ID_KEY, clientId.trim());
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedClientId() {
  try {
    localStorage.removeItem(CLIENT_ID_KEY);
  } catch {
    // Ignore
  }
}

export function getSavedSpotifySession(): SpotifySession | null {
  try {
    const raw = localStorage.getItem(SPOTIFY_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpotifySession;
    if (!parsed.accessToken) return null;
    if (Date.now() >= parsed.expiresAt && !parsed.refreshToken) {
      localStorage.removeItem(SPOTIFY_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSpotifySession() {
  try {
    localStorage.removeItem(SPOTIFY_SESSION_KEY);
    localStorage.removeItem(VERIFIER_KEY);
    localStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    sessionStorage.removeItem(STATE_KEY);
  } catch {
    // Ignore
  }
}

function generateRandomString(length: number): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => possible[v % possible.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return window.crypto.subtle.digest('SHA-256', data);
}

function base64encode(input: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(input)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function parseSpotifyTrackId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const uriMatch = trimmed.match(/^spotify:track:([A-Za-z0-9]{15,30})$/);
  if (uriMatch) return uriMatch[1];

  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(candidate);
    if (!/(^|\.)spotify\.com$/i.test(url.hostname)) return null;
    const pathMatch = url.pathname.match(/\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/([A-Za-z0-9]{15,30})/i);
    if (pathMatch) return pathMatch[1];
  } catch {
    return null;
  }
  return null;
}

export function buildSpotifyEmbedUrl(trackId: string): string {
  return `https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator`;
}

export function buildSpotifyTrackUrl(trackId: string): string {
  return `https://open.spotify.com/track/${encodeURIComponent(trackId)}`;
}

export function buildPastedSpotifySong(
  trackId: string,
  meta?: { title?: string; artist?: string; artworkUrl?: string; durationSec?: number }
): Song {
  const seed = trackId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 100;
  return {
    id: `sp-${trackId}`,
    title: meta?.title || 'Spotify дуу',
    artist: meta?.artist || 'Spotify холбоос',
    durationSec: meta?.durationSec || 180,
    genre: 'Spotify',
    source: 'spotify',
    spotifyUri: `spotify:track:${trackId}`,
    spotifyUrl: buildSpotifyTrackUrl(trackId),
    spotifyTrackId: trackId,
    artworkUrl: meta?.artworkUrl,
    sleeveBg: '#121316',
    sleeveAccent: '#1DB954',
    sleeveText: '#F2EFE9',
    seed,
    waveform: buildWaveform(seed, 36),
  };
}

export async function buildSpotifyAuthorizeUrl(clientId: string): Promise<string> {
  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('Эхлээд Spotify Client ID-гаа оруулна уу.');
  }

  saveClientId(cleanId);
  const codeVerifier = generateRandomString(64);
  const state = generateRandomString(24);
  const hashed = await sha256(codeVerifier);
  const codeChallenge = base64encode(hashed);

  // Store PKCE verifier/state in localStorage so the new tab / popup shares them on redirect back
  localStorage.setItem(VERIFIER_KEY, codeVerifier);
  localStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: cleanId,
    scope: SPOTIFY_SCOPES,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    redirect_uri: getRedirectUri(),
    state,
  });

  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function startSpotifyPkceAuth(clientId: string): Promise<{ url: string; opened: boolean }> {
  const url = await buildSpotifyAuthorizeUrl(clientId);
  const popup = window.open(url, '_blank');
  return { url, opened: Boolean(popup) };
}

let inFlightCallback: Promise<SpotifySession | null> | null = null;

export function handleSpotifyCallback(): Promise<SpotifySession | null> {
  if (inFlightCallback) return inFlightCallback;
  inFlightCallback = runSpotifyCallback();
  return inFlightCallback;
}

async function runSpotifyCallback(): Promise<SpotifySession | null> {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const error = params.get('error');
  const returnedState = params.get('state');

  if (error) {
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error(`Spotify холболт амжилтгүй: ${error}`);
  }

  if (!code) return null;

  const expectedState = localStorage.getItem(STATE_KEY);
  const codeVerifier = localStorage.getItem(VERIFIER_KEY);
  const clientId = getSavedClientId();

  window.history.replaceState({}, document.title, window.location.pathname);

  if (!codeVerifier || !clientId || (expectedState && returnedState !== expectedState)) {
    throw new Error('PKCE баталгаажуулалтын мэдээлэл олдсонгүй. Дахин холбогдоно уу.');
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: codeVerifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error('Spotify токен авахад алдаа гарлаа. Client ID болон Redirect URI-аа шалгана уу.');
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  let displayName: string | undefined;
  try {
    const meRes = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (meRes.ok) {
      const me = (await meRes.json()) as { display_name?: string; id?: string };
      displayName = me.display_name || me.id;
    }
  } catch {
    // Profile optional
  }

  const session: SpotifySession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + Math.max(60, data.expires_in - 60) * 1000,
    clientId,
    displayName,
  };

  localStorage.setItem(SPOTIFY_SESSION_KEY, JSON.stringify(session));
  localStorage.removeItem(VERIFIER_KEY);
  localStorage.removeItem(STATE_KEY);
  return session;
}

export async function refreshSpotifySession(
  current: SpotifySession
): Promise<SpotifySession | null> {
  if (!current.refreshToken || !current.clientId) return null;
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: current.refreshToken,
    client_id: current.clientId,
  });
  try {
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    const next: SpotifySession = {
      ...current,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || current.refreshToken,
      expiresAt: Date.now() + Math.max(60, data.expires_in - 60) * 1000,
    };
    localStorage.setItem(SPOTIFY_SESSION_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

interface SpotifyTrackRaw {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  preview_url: string | null;
  external_urls?: { spotify?: string };
  artists: { name: string }[];
  album?: { name: string; images?: { url: string }[] };
}

function mapSpotifyTrack(t: SpotifyTrackRaw, seed: number): Song {
  return {
    id: `sp-${t.id}`,
    title: t.name,
    artist: t.artists.map((a) => a.name).join(', '),
    album: t.album?.name,
    durationSec: Math.round((t.duration_ms || 180000) / 1000),
    genre: 'Spotify',
    source: 'spotify',
    audioUrl: t.preview_url || undefined,
    spotifyUri: t.uri,
    spotifyUrl: t.external_urls?.spotify || buildSpotifyTrackUrl(t.id),
    spotifyTrackId: t.id,
    artworkUrl: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url,
    sleeveBg: '#121316',
    sleeveAccent: '#1DB954',
    sleeveText: '#F2EFE9',
    seed,
    waveform: buildWaveform(seed, 36),
  };
}

export async function fetchSpotifyTrackById(
  accessToken: string,
  trackId: string
): Promise<Song | null> {
  const res = await fetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(trackId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const raw = (await res.json()) as SpotifyTrackRaw;
  return mapSpotifyTrack(raw, 150);
}

export async function searchSpotifyTracks(accessToken: string, query: string): Promise<Song[]> {
  if (!query.trim()) return [];
  const res = await fetch(
    `https://api.spotify.com/v1/search?type=track&limit=16&q=${encodeURIComponent(query.trim())}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new Error('SPOTIFY_UNAUTHORIZED');
  if (!res.ok) throw new Error('Spotify хайлт амжилтгүй боллоо.');
  const json = (await res.json()) as { tracks?: { items?: SpotifyTrackRaw[] } };
  return (json.tracks?.items || []).map((t, i) => mapSpotifyTrack(t, i + 100));
}

export async function fetchSpotifyLibrary(accessToken: string): Promise<{
  playlists: Playlist[];
  artists: Artist[];
}> {
  const plRes = await fetch('https://api.spotify.com/v1/me/playlists?limit=20', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (plRes.status === 401) throw new Error('SPOTIFY_UNAUTHORIZED');

  const playlists: Playlist[] = [];
  if (plRes.ok) {
    const data = (await plRes.json()) as {
      items?: {
        id: string;
        name: string;
        description?: string;
        images?: { url: string }[];
        tracks?: { total: number };
      }[];
    };
    (data.items || []).forEach((p) => {
      playlists.push({
        id: `sp-pl-${p.id}`,
        title: p.name,
        description: p.description || `${p.tracks?.total ?? 0} дуу`,
        songIds: [],
        accentBg: '#181A1E',
        accentText: '#F2EFE9',
        artworkUrl: p.images?.[0]?.url,
        isSpotify: true,
      });
    });
  }

  return { playlists, artists: [] };
}

export async function fetchSpotifyPlaylistTracks(
  accessToken: string,
  playlistId: string
): Promise<Song[]> {
  const cleanId = playlistId.replace(/^sp-pl-/, '');
  const res = await fetch(`https://api.spotify.com/v1/playlists/${cleanId}/tracks?limit=30`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new Error('SPOTIFY_UNAUTHORIZED');
  if (!res.ok) throw new Error('Плейлист уншиж чадсангүй.');
  const data = (await res.json()) as { items?: { track: SpotifyTrackRaw | null }[] };
  return (data.items || [])
    .filter((i): i is { track: SpotifyTrackRaw } => Boolean(i.track && i.track.id))
    .map(({ track: t }, idx) => mapSpotifyTrack(t, idx + 200));
}

export async function fetchSpotifyRecentlyPlayed(accessToken: string): Promise<Song[]> {
  const res = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=20', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new Error('SPOTIFY_UNAUTHORIZED');
  if (!res.ok) throw new Error('Сүүлд сонссон дууг уншиж чадсангүй.');
  const data = (await res.json()) as { items?: { track: SpotifyTrackRaw | null }[] };
  const seen = new Set<string>();
  const unique: Song[] = [];
  (data.items || []).forEach((item, idx) => {
    const t = item.track;
    if (t && t.id && !seen.has(t.id)) {
      seen.add(t.id);
      unique.push(mapSpotifyTrack(t, idx + 300));
    }
  });
  return unique;
}

export async function fetchSpotifySavedTracks(accessToken: string): Promise<Song[]> {
  const res = await fetch('https://api.spotify.com/v1/me/tracks?limit=25', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new Error('SPOTIFY_UNAUTHORIZED');
  if (!res.ok) throw new Error('Хадгалсан дуунуудыг уншиж чадсангүй.');
  const data = (await res.json()) as { items?: { track: SpotifyTrackRaw | null }[] };
  return (data.items || [])
    .filter((i): i is { track: SpotifyTrackRaw } => Boolean(i.track && i.track.id))
    .map(({ track: t }, idx) => mapSpotifyTrack(t, idx + 400));
}
