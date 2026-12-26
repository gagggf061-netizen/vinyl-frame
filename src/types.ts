export type SongSource = 'demo' | 'mp3' | 'spotify';

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  year?: string;
  genre: string;
  source: SongSource;
  audioUrl?: string; // Object URL for MP3 or preview_url for Spotify
  spotifyUri?: string;
  spotifyUrl?: string; // https://open.spotify.com/track/...
  spotifyTrackId?: string;
  youtubeId?: string;
  youtubeUrl?: string; // https://www.youtube.com/watch?v=...
  youtubeFallbackIds?: string[];
  youtubeTitle?: string;
  youtubeChannel?: string;
  youtubeMatchQuality?: 'official' | 'topic' | 'other';
  fileName?: string; // Original MP3 file name for order details
  fileType?: string; // Original MP3 MIME type for order metadata
  fileSize?: number; // Original MP3 file size in bytes
  artworkUrl?: string; // Smaller (~300px) cover artwork for cards/rows
  artworkUrlLarge?: string; // Larger (~640px) cover artwork for hero/mini player/downloads
  // Deterministic palette for typographic vinyl sleeve cards (zero broken images)
  sleeveBg: string;
  sleeveAccent: string;
  sleeveText: string;
  seed: number;
  waveform: number[];
  // Optional customized center label picture for vinyl disc (MP3 flow)
  customLabelUrl?: string;
  customLabelZoom?: number;
  customLabelOffsetX?: number;
  customLabelOffsetY?: number;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  songIds: string[];
  accentBg: string;
  accentText: string;
  artworkUrl?: string;
  isSpotify?: boolean;
}

export interface Artist {
  id: string;
  name: string;
  genre: string;
  accentBg: string;
  artworkUrl?: string;
}

export interface DiscHotspot {
  cx: number;
  cy: number;
  width: number;
}

export interface FrameInnerRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface FrameBackgroundState {
  presetId: string; // 'white' | preset id | 'custom'
  customImageUrl: string | null;
  customImageFileName?: string;
  customImageFileType?: string;
  customImageFileSize?: number;
  customImageScale?: number;   // 1..3 (default 1)
  customImageOffsetX?: number; // % translation relative to matte width
  customImageOffsetY?: number; // % translation relative to matte height
}

export interface FrameImageCrop {
  left: number;   // % of original image width trimmed from left
  right: number;  // % of original image width trimmed from right
  top: number;    // % of original image height trimmed from top
  bottom: number; // % of original image height trimmed from bottom
}

export interface FrameProduct {
  id: string;
  name: string;
  shortName: string;
  discCount: 6 | 9 | 12 | 16;
  imageUrl: string;
  aspectRatioCss: string;
  imageCrop: FrameImageCrop;
  innerMatte: FrameInnerRect;
  bigDisc: DiscHotspot;
  smallDiscs: DiscHotspot[];
  subtitle: string;
  description: string;
  layoutHint: string;
  features: string[];
  gridCols: number;
  isLit?: boolean;
  aspectClass: string;
}

export type DiscAssignments = Record<number, Song | null>;

export interface SpotifySession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  clientId: string;
  displayName?: string;
}

export type AppView = 'main' | 'songs' | 'order';
export type StudioSource = 'demo' | 'spotify' | 'mp3';

