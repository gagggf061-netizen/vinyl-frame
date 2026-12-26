import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ImagePlus, Play, Search, Trash2, Upload, X } from 'lucide-react';
import { buildWaveform } from '../data/catalog';
import {
  buildTrackEmbedUrl,
  getCachedTrackArtwork,
  MONGOLIAN_TRACKS,
  useTrackArtworks,
} from '../data/mongolianTracks';
import type { DiscAssignments, FrameBackgroundState, FrameProduct, Song } from '../types';
import { ambientVinylPlayer } from '../utils/ambientAudio';
import { FrameBackgroundPicker } from './FrameBackgroundPicker';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';
import { AssignedDiscArtwork, BlankVinylDisc, VinylDiscPreview } from './VinylDiscPreview';
import { CustomLabelData, VinylLabelEditorModal } from './VinylLabelEditorModal';

const MP3_STORAGE_KEY = 'vinyl_frame_uploaded_mp3_meta_v1';
const DRAG_THRESHOLD_PX = 6;
const TOUCH_LONG_PRESS_MS = 220;

type DropTarget = 'big' | number | null;

interface SpotifyEmbedController {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  addListener: (event: string, cb: (e: { data?: { isPaused?: boolean } }) => void) => void;
  destroy?: () => void;
}

interface SpotifyIframeApi {
  createController: (
    element: HTMLElement,
    options: { uri: string; width: string | number; height: number; theme?: string },
    callback: (controller: SpotifyEmbedController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
    __spotifyIframeApi?: SpotifyIframeApi;
  }
}

let spotifyApiPromise: Promise<SpotifyIframeApi> | null = null;
function loadSpotifyIframeApi(): Promise<SpotifyIframeApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no-window'));
  if (window.__spotifyIframeApi) return Promise.resolve(window.__spotifyIframeApi);
  if (spotifyApiPromise) return spotifyApiPromise;

  spotifyApiPromise = new Promise<SpotifyIframeApi>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      spotifyApiPromise = null;
      reject(new Error('spotify-iframe-api-timeout'));
    }, 4500);

    const prevReady = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (api: SpotifyIframeApi) => {
      window.clearTimeout(timeout);
      window.__spotifyIframeApi = api;
      if (typeof prevReady === 'function') prevReady(api);
      resolve(api);
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://open.spotify.com/embed/iframe-api/v1"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        spotifyApiPromise = null;
        reject(new Error('spotify-iframe-api-load-error'));
      };
      document.head.appendChild(script);
    }
  });

  return spotifyApiPromise;
}

interface SongPickerWindowProps {
  selectedFrame: FrameProduct;
  assignments: DiscAssignments;
  onUpdateAssignments: (next: DiscAssignments) => void;
  uploadedCoverUrl: string | null;
  onUploadCoverUrl: (url: string | null) => void;
  frameBackground: FrameBackgroundState;
  onChangeFrameBackground: (next: FrameBackgroundState) => void;
  onBack: () => void;
}

interface PendingDrag {
  pointerId: number;
  pointerType: string;
  song: Song;
  sourceSlot: number | null;
  startX: number;
  startY: number;
  fromSlot: boolean;
}

interface ActiveDrag {
  pointerId: number;
  song: Song;
  sourceSlot: number | null;
}

interface ArtistGroup {
  artist: string;
  songs: Song[];
}

function getPrimaryArtist(artistField: string): string {
  const first = artistField.split(',')[0]?.trim();
  return first || artistField.trim() || 'Бусад';
}

function getTitleInitial(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '♪';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

function sanitizeReloadSong(value: unknown): Song | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as Partial<Song>;
  if (
    typeof s.id !== 'string' ||
    !s.id ||
    typeof s.title !== 'string' ||
    typeof s.artist !== 'string' ||
    typeof s.source !== 'string' ||
    !Array.isArray(s.waveform) ||
    s.waveform.length === 0
  ) {
    return null;
  }
  if (s.audioUrl && s.audioUrl.startsWith('blob:')) {
    const copy = { ...(s as Song) };
    delete copy.audioUrl;
    return copy;
  }
  return s as Song;
}

function loadSavedMp3s(): Song[] {
  try {
    const raw = localStorage.getItem(MP3_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeReloadSong).filter((s): s is Song => s !== null);
  } catch {
    return [];
  }
}

function isSameSong(a: Song | null | undefined, b: Song): boolean {
  if (!a) return false;
  if (a.id === b.id) return true;
  if (a.spotifyTrackId && b.spotifyTrackId && a.spotifyTrackId === b.spotifyTrackId) {
    return true;
  }
  return false;
}

function RoundSongDisc({
  song,
  artworkUrl,
  sizeClass = 'w-full aspect-square',
  spinning = false,
  selected = false,
  active = false,
}: {
  song: Song;
  artworkUrl?: string;
  sizeClass?: string;
  spinning?: boolean;
  selected?: boolean;
  active?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = song.customLabelUrl || artworkUrl || song.artworkUrl || undefined;
  const showImage = Boolean(src && failedSrc !== src);

  return (
    <div
      className={`relative rounded-full aspect-square shrink-0 overflow-hidden flex items-center justify-center transition-all duration-200 select-none ${sizeClass} ${
        selected
          ? 'ring-3 ring-[#912822] shadow-[0_0_0_3px_rgba(145,40,34,0.18),0_10px_22px_rgba(20,20,19,0.2)]'
          : active
            ? 'ring-2 ring-[#D99B3D] shadow-[0_0_0_3px_rgba(217,155,61,0.22),0_10px_22px_rgba(20,20,19,0.18)]'
            : 'ring-1 ring-black/15 shadow-[0_8px_20px_rgba(20,20,19,0.16)]'
      }`}
      style={{
        background:
          'repeating-radial-gradient(circle at center, #141416 0px, #141416 2px, #2A2A2E 3px, #161618 4.2px)',
      }}
    >
      <div
        className={`relative w-full h-full rounded-full flex items-center justify-center ${
          spinning ? 'animate-vinyl-play' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'conic-gradient(from 40deg, rgba(255,255,255,0.2) 0deg, transparent 50deg, rgba(255,255,255,0.12) 195deg, transparent 250deg)',
          }}
        />
        <div
          className="relative z-10 w-[80%] h-[80%] rounded-full overflow-hidden flex items-center justify-center border border-white/35"
          style={
            showImage
              ? undefined
              : {
                  background: `radial-gradient(circle at 30% 25%, ${song.sleeveAccent} 0%, ${song.sleeveBg} 70%, #141413 100%)`,
                }
          }
        >
          {showImage ? (
            <img
              src={src}
              alt={song.title}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setFailedSrc(src || null)}
              className="w-full h-full object-cover pointer-events-none"
            />
          ) : (
            <span className="text-base font-bold text-white/95 select-none">
              {getTitleInitial(song.title)}
            </span>
          )}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-20 w-[16%] h-[16%] rounded-full bg-[#F2EFE9]/95 border border-black/30"
        />
      </div>

      {/* Selected indicator: clean check badge directly on the disc (no text button) */}
      {selected && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 z-30 h-5 w-5 rounded-full bg-[#912822] text-white border-2 border-white shadow flex items-center justify-center"
        >
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
      )}
    </div>
  );
}

export function SongPickerWindow({
  selectedFrame,
  assignments,
  onUpdateAssignments,
  uploadedCoverUrl,
  frameBackground,
  onChangeFrameBackground,
  onBack,
}: SongPickerWindowProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedSongs, setUploadedSongs] = useState<Song[]>(() => loadSavedMp3s());
  const [playingSong, setPlayingSong] = useState<Song | null>(null);
  const [isPlayingNow, setIsPlayingNow] = useState(false);
  const [embedMode, setEmbedMode] = useState<'iframe' | 'controller'>('controller');
  const [userTappedPlay, setUserTappedPlay] = useState(false);
  const [playAttemptKey, setPlayAttemptKey] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingVinylSong, setEditingVinylSong] = useState<Song | null>(null);

  // Pointer drag-and-drop onto the real frame photo
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [hoverTarget, setHoverTarget] = useState<DropTarget>(null);
  const [snappingSlot, setSnappingSlot] = useState<number | null>(null);

  const embedSectionRef = useRef<HTMLElement | null>(null);
  const mp3SectionRef = useRef<HTMLElement | null>(null);
  const embedHostRef = useRef<HTMLDivElement | null>(null);
  const embedControllerRef = useRef<SpotifyEmbedController | null>(null);
  const embedInnerElRef = useRef<HTMLDivElement | null>(null);
  const mountedUriRef = useRef<string | null>(null);
  const pendingTrackUriRef = useRef<string | null>(null);
  const hasUserRequestedPlayRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);
  const bigDiscElRef = useRef<HTMLDivElement | null>(null);
  const slotElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const pendingDragRef = useRef<PendingDrag | null>(null);
  const activeDragRef = useRef<ActiveDrag | null>(null);
  const hoverTargetRef = useRef<DropTarget>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const suppressClickUntilRef = useRef(0);

  const assignmentsRef = useRef<DiscAssignments>(assignments);
  const maxDiscsRef = useRef<number>(selectedFrame.discCount);
  const onUpdateAssignmentsRef = useRef(onUpdateAssignments);
  const resolveArtworkRef = useRef<(song: Song) => string | undefined>(() => undefined);
  const showNoticeRef = useRef<(msg: string) => void>(() => {});
  const startPlaybackRef = useRef<(song: Song) => void>(() => {});

  const artworkMap = useTrackArtworks(MONGOLIAN_TRACKS);

  const resolveArtwork = (song: Song): string | undefined => {
    if (song.customLabelUrl) return song.customLabelUrl;
    if (song.source === 'mp3') return song.artworkUrl || uploadedCoverUrl || undefined;
    if (song.spotifyTrackId) {
      return (
        artworkMap[song.spotifyTrackId] ||
        getCachedTrackArtwork(song.spotifyTrackId) ||
        song.artworkUrl
      );
    }
    return song.artworkUrl;
  };

  assignmentsRef.current = assignments;
  maxDiscsRef.current = selectedFrame.discCount;
  onUpdateAssignmentsRef.current = onUpdateAssignments;
  resolveArtworkRef.current = resolveArtwork;

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  };
  showNoticeRef.current = showNotice;

  const triggerSnap = (slot: number) => {
    setSnappingSlot(slot);
    if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    snapTimerRef.current = window.setTimeout(() => setSnappingSlot(null), 460);
  };

  const destroySpotifyController = () => {
    try {
      embedControllerRef.current?.destroy?.();
    } catch {
      // Ignore
    }
    embedControllerRef.current = null;
    mountedUriRef.current = null;
    if (embedInnerElRef.current) {
      embedInnerElRef.current.remove();
      embedInnerElRef.current = null;
    }
    if (embedHostRef.current) {
      embedHostRef.current.innerHTML = '';
    }
  };

  const scrollPlayerIntoView = (target: 'spotify' | 'mp3') => {
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    window.requestAnimationFrame(() => {
      scrollTimerRef.current = window.setTimeout(() => {
        const el = target === 'mp3' ? mp3SectionRef.current : embedSectionRef.current;
        el?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    });
  };

  // Stop any hero ambient audio on mount and clean up timers/controller on unmount
  useEffect(() => {
    ambientVinylPlayer.pause();
    return () => {
      ambientVinylPlayer.pause();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      destroySpotifyController();
    };
  }, []);

  // Reset selected target slot if frame count shrinks
  useEffect(() => {
    if (selectedSlot !== null && selectedSlot >= selectedFrame.discCount) {
      setSelectedSlot(null);
    }
  }, [selectedFrame.discCount, selectedSlot]);

  // Persist uploaded MP3 metadata (strip blob URLs)
  useEffect(() => {
    try {
      const clean = uploadedSongs
        .map((s) => sanitizeReloadSong(s))
        .filter((s): s is Song => s !== null);
      if (clean.length === 0) {
        localStorage.removeItem(MP3_STORAGE_KEY);
      } else {
        localStorage.setItem(MP3_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch {
      // Ignore quota errors
    }
  }, [uploadedSongs]);

  // Pre-create and pre-load the official Spotify iFrame API controller BEFORE the user taps play,
  // so pressing any song's play button calls loadUri() + play() synchronously inside the click gesture.
  useEffect(() => {
    if (embedMode !== 'controller') return;
    const hostEl = embedHostRef.current;
    if (!hostEl) return;

    const initialTrack = MONGOLIAN_TRACKS[0];
    if (!initialTrack?.spotifyTrackId) {
      setEmbedMode('iframe');
      return;
    }

    const initialUri = pendingTrackUriRef.current || `spotify:track:${initialTrack.spotifyTrackId}`;
    let cancelled = false;
    let settled = false;
    let fallbackTimer: number | null = null;

    const switchToIframeFallback = () => {
      if (cancelled || settled) return;
      destroySpotifyController();
      setEmbedMode('iframe');
    };

    fallbackTimer = window.setTimeout(switchToIframeFallback, 4500);

    loadSpotifyIframeApi()
      .then((api) => {
        if (cancelled) return;
        const liveHost = embedHostRef.current;
        if (!liveHost) return;

        destroySpotifyController();
        const inner = document.createElement('div');
        inner.className = 'w-full h-[152px]';
        liveHost.appendChild(inner);
        embedInnerElRef.current = inner;

        const targetUri = pendingTrackUriRef.current || initialUri;
        try {
          api.createController(
            inner,
            {
              uri: targetUri,
              width: '100%',
              height: 152,
            },
            (controller) => {
              if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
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
              embedControllerRef.current = controller;
              mountedUriRef.current = targetUri;

              const createdIframe = liveHost.querySelector('iframe');
              if (createdIframe) {
                createdIframe.classList.add('block', 'w-full', 'h-[152px]', 'border-0', 'rounded-2xl');
                createdIframe.setAttribute(
                  'allow',
                  'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'
                );
              }

              controller.addListener('ready', () => {
                if (cancelled) return;
                // Only play on ready if the user explicitly tapped a song's play button
                if (!hasUserRequestedPlayRef.current) return;
                try {
                  const desired = pendingTrackUriRef.current;
                  if (desired && desired !== mountedUriRef.current) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Ignore autoplay restriction; user can press play inside embed
                }
              });

              controller.addListener('playback_update', (event) => {
                if (typeof event?.data?.isPaused === 'boolean') {
                  setIsPlayingNow(!event.data.isPaused);
                }
              });

              // If the user already tapped a song before the controller finished loading, start it now
              if (hasUserRequestedPlayRef.current) {
                try {
                  const desired = pendingTrackUriRef.current;
                  if (desired && desired !== targetUri) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Ignore autoplay restriction
                }
              }
            }
          );
        } catch {
          if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
          switchToIframeFallback();
        }
      })
      .catch(() => {
        if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
        switchToIframeFallback();
      });

    return () => {
      cancelled = true;
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [embedMode]);

  const startSongPlayback = (song: Song) => {
    ambientVinylPlayer.pause();

    if (song.source === 'mp3') {
      hasUserRequestedPlayRef.current = false;
      try {
        embedControllerRef.current?.pause();
      } catch {
        // Ignore
      }
      setPlayingSong(song);
      setIsPlayingNow(Boolean(song.audioUrl));
      scrollPlayerIntoView('mp3');
      if (!song.audioUrl) {
        showNotice('Энэ MP3 файлыг дахин оруулан тоглуулна уу');
      }
      return;
    }

    const uri = song.spotifyTrackId ? `spotify:track:${song.spotifyTrackId}` : null;
    if (!uri) {
      setPlayingSong(song);
      setIsPlayingNow(false);
      return;
    }

    hasUserRequestedPlayRef.current = true;
    pendingTrackUriRef.current = uri;
    setUserTappedPlay(true);
    setPlayingSong(song);
    setIsPlayingNow(true);
    scrollPlayerIntoView('spotify');

    const hostEl = embedHostRef.current;
    const hasLiveController = Boolean(
      embedControllerRef.current &&
        hostEl &&
        hostEl.querySelector('iframe')
    );

    if (embedMode === 'controller' && hasLiveController && embedControllerRef.current) {
      // Call loadUri (only when track changes) + play() SYNCHRONOUSLY inside the user's click handler
      try {
        if (mountedUriRef.current !== uri) {
          mountedUriRef.current = uri;
          embedControllerRef.current.loadUri(uri);
        }
        embedControllerRef.current.play();
      } catch {
        destroySpotifyController();
        setEmbedMode('iframe');
        setPlayAttemptKey((k) => k + 1);
      }
      return;
    }

    if (embedMode === 'iframe') {
      // Re-mount the plain iframe with autoplay=1 on tap
      setPlayAttemptKey((k) => k + 1);
    }
  };
  startPlaybackRef.current = startSongPlayback;

  // Global pointer drag-and-drop onto the REAL frame photo
  useEffect(() => {
    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };

    const detectTarget = (x: number, y: number): DropTarget => {
      const count = maxDiscsRef.current;
      for (let i = 0; i < count; i++) {
        const el = slotElsRef.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const dist = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (dist <= r.width / 2 + 12) return i;
      }
      const bigEl = bigDiscElRef.current;
      if (bigEl) {
        const r = bigEl.getBoundingClientRect();
        const dist = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (dist <= r.width / 2 + 14) return 'big';
      }
      const frameEl = frameBoxRef.current;
      if (frameEl) {
        const fr = frameEl.getBoundingClientRect();
        if (x >= fr.left && x <= fr.right && y >= fr.top && y <= fr.bottom) {
          for (let i = 0; i < count; i++) {
            if (!assignmentsRef.current[i]) return i;
          }
          return 0;
        }
      }
      return null;
    };

    const updateGhost = (x: number, y: number) => {
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(1.06)`;
      }
    };

    const setHoverSafe = (t: DropTarget) => {
      if (hoverTargetRef.current !== t) {
        hoverTargetRef.current = t;
        setHoverTarget(t);
      }
    };

    const handleDrop = (drag: ActiveDrag, target: DropTarget) => {
      if (target === null) return;
      if (target === 'big') {
        startPlaybackRef.current(drag.song);
        return;
      }

      const current = assignmentsRef.current;
      const next: DiscAssignments = { ...current };

      if (drag.sourceSlot !== null) {
        if (drag.sourceSlot === target) return;
        const moving = current[drag.sourceSlot];
        if (!moving) return;
        const displaced = current[target];
        if (displaced) {
          next[target] = moving;
          next[drag.sourceSlot] = displaced;
        } else {
          next[target] = moving;
          delete next[drag.sourceSlot];
        }
        onUpdateAssignmentsRef.current(next);
        triggerSnap(target);
        return;
      }

      const resolvedArt = resolveArtworkRef.current(drag.song);
      const enriched: Song = {
        ...drag.song,
        ...(resolvedArt ? { artworkUrl: resolvedArt } : {}),
      };

      let existingSlot = -1;
      for (let i = 0; i < maxDiscsRef.current; i++) {
        if (isSameSong(current[i], enriched)) {
          existingSlot = i;
          break;
        }
      }

      if (existingSlot === target) {
        showNoticeRef.current(`"${enriched.title}" аль хэдийн #${target + 1} дискэнд байна`);
        return;
      }

      const occupant = current[target];
      if (existingSlot !== -1) {
        if (occupant) {
          next[existingSlot] = occupant;
          next[target] = enriched;
        } else {
          next[target] = enriched;
          delete next[existingSlot];
        }
      } else {
        next[target] = enriched;
      }

      onUpdateAssignmentsRef.current(next);
      triggerSnap(target);
      showNoticeRef.current(
        occupant
          ? `#${target + 1} дискэнд "${enriched.title}" солилоо`
          : `#${target + 1} дискэнд "${enriched.title}" нэмэгдлээ`
      );
    };

    const promoteDrag = (pending: PendingDrag, x: number, y: number) => {
      clearLongPress();
      const promoted: ActiveDrag = {
        pointerId: pending.pointerId,
        song: pending.song,
        sourceSlot: pending.sourceSlot,
      };
      activeDragRef.current = promoted;
      pendingDragRef.current = null;
      setActiveDrag(promoted);
      setHoverSafe(detectTarget(x, y));
      window.requestAnimationFrame(() => updateGhost(x, y));
    };

    const onPointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      const active = activeDragRef.current;
      if (!pending && !active) return;
      const id = active ? active.pointerId : pending!.pointerId;
      if (e.pointerId !== id) return;

      pointerPosRef.current = { x: e.clientX, y: e.clientY };

      if (!active && pending) {
        const dx = e.clientX - pending.startX;
        const dy = e.clientY - pending.startY;
        const dist = Math.hypot(dx, dy);

        // Inside the frame photo or using mouse: immediate threshold drag
        if (pending.fromSlot || pending.pointerType === 'mouse') {
          if (dist < DRAG_THRESHOLD_PX) return;
          promoteDrag(pending, e.clientX, e.clientY);
          if (e.cancelable) e.preventDefault();
          return;
        }

        // Touch inside sideways-scrolling artist row:
        // upward vertical drag promotes immediately to drag-to-frame;
        // horizontal swipe cancels pending drag so native sideways scrolling stays silky smooth!
        if (dist >= 10) {
          if (dy < -8 && Math.abs(dy) > Math.abs(dx) * 1.2) {
            promoteDrag(pending, e.clientX, e.clientY);
            if (e.cancelable) e.preventDefault();
          } else {
            clearLongPress();
            pendingDragRef.current = null;
          }
        }
        return;
      }

      if (active) {
        if (e.cancelable) e.preventDefault();
        updateGhost(e.clientX, e.clientY);
        setHoverSafe(detectTarget(e.clientX, e.clientY));
      }
    };

    const onEnd = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      const active = activeDragRef.current;
      if (pending && e.pointerId === pending.pointerId) {
        clearLongPress();
        pendingDragRef.current = null;
        return;
      }
      if (!active || e.pointerId !== active.pointerId) return;
      clearLongPress();

      if (e.type === 'pointerup') {
        const drop = detectTarget(e.clientX, e.clientY);
        suppressClickUntilRef.current = performance.now() + 360;
        handleDrop(active, drop);
      }

      activeDragRef.current = null;
      pendingDragRef.current = null;
      setActiveDrag(null);
      setHoverSafe(null);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      clearLongPress();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, []);

  const beginDiscDrag = (
    e: React.PointerEvent,
    song: Song,
    sourceSlot: number | null = null,
    fromSlot = false
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element | null)?.closest('[data-slot-remove]')) return;
    pointerPosRef.current = { x: e.clientX, y: e.clientY };

    const pending: PendingDrag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      song,
      sourceSlot,
      startX: e.clientX,
      startY: e.clientY,
      fromSlot,
    };
    pendingDragRef.current = pending;

    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    // On touch inside a horizontal scrolling row, long-press (~220ms) also initiates drag-to-frame
    if (!fromSlot && e.pointerType !== 'mouse') {
      longPressTimerRef.current = window.setTimeout(() => {
        if (pendingDragRef.current?.pointerId === pending.pointerId && !activeDragRef.current) {
          const promoted: ActiveDrag = {
            pointerId: pending.pointerId,
            song: pending.song,
            sourceSlot: pending.sourceSlot,
          };
          activeDragRef.current = promoted;
          pendingDragRef.current = null;
          setActiveDrag(promoted);
          if (ghostRef.current) {
            ghostRef.current.style.transform = `translate3d(${pointerPosRef.current.x}px, ${pointerPosRef.current.y}px, 0) translate(-50%, -50%) scale(1.06)`;
          }
        }
      }, TOUCH_LONG_PRESS_MS);
    }
  };

  const assignedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < selectedFrame.discCount; i++) {
      if (assignments[i]) count++;
    }
    return count;
  }, [assignments, selectedFrame.discCount]);

  const isSongAssigned = (song: Song): boolean => {
    for (let i = 0; i < selectedFrame.discCount; i++) {
      if (isSameSong(assignments[i], song)) return true;
    }
    return false;
  };

  const insertSongToFrame = (song: Song, labelOverride?: CustomLabelData) => {
    const count = selectedFrame.discCount;

    if (labelOverride) {
      for (let i = 0; i < count; i++) {
        if (assignments[i]?.id === song.id) {
          const updated: Song = {
            ...song,
            artworkUrl: resolveArtwork(song),
            customLabelUrl: labelOverride.customLabelUrl,
            customLabelZoom: labelOverride.customLabelZoom,
            customLabelOffsetX: labelOverride.customLabelOffsetX,
            customLabelOffsetY: labelOverride.customLabelOffsetY,
          };
          onUpdateAssignments({ ...assignments, [i]: updated });
          setUploadedSongs((prev) => prev.map((s) => (s.id === song.id ? updated : s)));
          if (playingSong?.id === song.id) setPlayingSong(updated);
          triggerSnap(i);
          return;
        }
      }
    }

    if (isSongAssigned(song) && !labelOverride) {
      showNotice(`"${song.title}" аль хэдийн жаазанд сонгогдсон байна`);
      return;
    }

    let targetSlot = -1;
    if (selectedSlot !== null && selectedSlot < count && !assignments[selectedSlot]) {
      targetSlot = selectedSlot;
    } else {
      for (let i = 0; i < count; i++) {
        if (!assignments[i]) {
          targetSlot = i;
          break;
        }
      }
    }

    if (targetSlot === -1) {
      showNotice(`Бүх ${count} диск дүүрсэн байна — × дарж суллана уу`);
      return;
    }

    const resolvedArt = resolveArtwork(song);
    const enriched: Song = {
      ...song,
      ...(resolvedArt ? { artworkUrl: resolvedArt } : {}),
      ...(labelOverride
        ? {
            customLabelUrl: labelOverride.customLabelUrl,
            customLabelZoom: labelOverride.customLabelZoom,
            customLabelOffsetX: labelOverride.customLabelOffsetX,
            customLabelOffsetY: labelOverride.customLabelOffsetY,
          }
        : {}),
    };

    onUpdateAssignments({
      ...assignments,
      [targetSlot]: enriched,
    });
    setSelectedSlot(null);
    triggerSnap(targetSlot);

    if (labelOverride) {
      setUploadedSongs((prev) => prev.map((s) => (s.id === song.id ? enriched : s)));
      if (playingSong?.id === song.id) setPlayingSong(enriched);
    }

    showNotice(`#${targetSlot + 1} дискэнд "${song.title}" орлоо`);
  };

  const removeSlot = (slotIdx: number) => {
    const next: DiscAssignments = { ...assignments };
    delete next[slotIdx];
    onUpdateAssignments(next);
  };

  const handleSmallDiscClick = (slotIdx: number) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    const existing = assignments[slotIdx];
    if (existing) {
      startSongPlayback(existing);
      return;
    }
    setSelectedSlot((prev) => (prev === slotIdx ? null : slotIdx));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (song: Song) => {
    if (!normalizedQuery) return true;
    return (
      song.title.toLowerCase().includes(normalizedQuery) ||
      song.artist.toLowerCase().includes(normalizedQuery) ||
      song.genre.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredMp3s = useMemo(
    () => uploadedSongs.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uploadedSongs, normalizedQuery]
  );

  // Group ALL 27 Mongolian songs EXACTLY ONCE under their primary artist
  const artistGroups = useMemo<ArtistGroup[]>(() => {
    const map = new Map<string, Song[]>();
    MONGOLIAN_TRACKS.forEach((song) => {
      if (!matchesQuery(song)) return;
      const artistKey = getPrimaryArtist(song.artist);
      const list = map.get(artistKey);
      if (list) list.push(song);
      else map.set(artistKey, [song]);
    });
    return Array.from(map.entries())
      .map(([artist, songs]) => ({ artist, songs }))
      .sort((a, b) => b.songs.length - a.songs.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedQuery]);

  const probeAudioDuration = (url: string): Promise<number> =>
    new Promise((resolve) => {
      const tempAudio = new Audio();
      tempAudio.preload = 'metadata';
      let settled = false;
      const finish = (secs: number) => {
        if (settled) return;
        settled = true;
        tempAudio.removeEventListener('loadedmetadata', onMeta);
        tempAudio.removeEventListener('error', onErr);
        tempAudio.src = '';
        resolve(Number.isFinite(secs) && secs > 0 ? Math.round(secs) : 180);
      };
      const onMeta = () => finish(tempAudio.duration);
      const onErr = () => finish(180);
      tempAudio.addEventListener('loadedmetadata', onMeta, { once: true });
      tempAudio.addEventListener('error', onErr, { once: true });
      window.setTimeout(() => finish(180), 2500);
      tempAudio.src = url;
    });

  const handleMp3Upload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const batchTimestamp = Date.now();
    void Promise.all(
      files.map(async (file, offset): Promise<Song> => {
        const objectUrl = URL.createObjectURL(file);
        const cleanTitle = file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const seed = (batchTimestamp + offset * 17) % 100;
        const durationSec = await probeAudioDuration(objectUrl);
        return {
          id: `mp3-${batchTimestamp}-${offset}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle || file.name,
          artist: 'Миний MP3',
          album: file.type.replace('audio/', '').toUpperCase() || 'MP3',
          durationSec,
          genre: 'MP3',
          source: 'mp3',
          fileName: file.name,
          audioUrl: objectUrl,
          sleeveBg: '#141413',
          sleeveAccent: '#912822',
          sleeveText: '#F2EFE9',
          seed,
          waveform: buildWaveform(seed, 36),
        };
      })
    ).then((newSongs) => {
      if (!newSongs.length) return;
      setUploadedSongs((prev) => [...newSongs, ...prev]);
      startSongPlayback(newSongs[0]);
      showNotice(
        newSongs.length === 1
          ? `MP3 нэмэгдлээ: "${newSongs[0].title}"`
          : `${newSongs.length} MP3 дуу нэмэгдлээ`
      );
    });
  };

  const handleDeleteMp3 = (songId: string) => {
    setUploadedSongs((prev) => {
      const target = prev.find((s) => s.id === songId);
      if (target?.audioUrl?.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(target.audioUrl);
        } catch {
          // Ignore
        }
      }
      return prev.filter((s) => s.id !== songId);
    });
    if (playingSong?.id === songId) {
      setIsPlayingNow(false);
      setPlayingSong(null);
    }
  };

  const bigDiscArt = playingSong ? resolveArtwork(playingSong) : undefined;
  const activeSpotifyTrackId =
    playingSong?.spotifyTrackId || MONGOLIAN_TRACKS[0]?.spotifyTrackId || '';
  const activeSpotifyTitle = playingSong?.spotifyTrackId
    ? playingSong.title
    : MONGOLIAN_TRACKS[0]?.title || 'Spotify';
  const showNativeMp3Audio = Boolean(playingSong && playingSong.source === 'mp3');

  return (
    <div className="min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] font-sans overflow-x-clip flex flex-col pb-14">
      {/* Hidden multi-MP3 input */}
      <input
        ref={mp3InputRef}
        type="file"
        accept="audio/mpeg,.mp3,audio/*,.wav,.m4a,.ogg"
        multiple
        onChange={handleMp3Upload}
        className="hidden"
      />

      {/* Floating disc ghost during pointer drag */}
      {activeDrag && (
        <div
          ref={ghostRef}
          aria-hidden="true"
          className="fixed left-0 top-0 z-[90] pointer-events-none will-change-transform flex flex-col items-center gap-1"
          style={{
            transform: `translate3d(${pointerPosRef.current.x}px, ${pointerPosRef.current.y}px, 0) translate(-50%, -50%) scale(1.06)`,
          }}
        >
          <RoundSongDisc
            song={activeDrag.song}
            artworkUrl={resolveArtwork(activeDrag.song)}
            sizeClass="w-16 h-16"
          />
          <span className="max-w-[140px] truncate rounded-full bg-[#141413]/92 text-white px-2.5 py-0.5 text-[10px] font-semibold shadow-md">
            {activeDrag.song.title}
          </span>
        </div>
      )}

      {/* Minimal Cream Top Bar (icon-only back affordance) */}
      <header className="sticky top-0 z-30 w-full bg-[#F2EFE9]/95 backdrop-blur-sm border-b border-black/10">
        <div className="max-w-[760px] mx-auto px-3.5 sm:px-6 h-13 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              ambientVinylPlayer.pause();
              try {
                embedControllerRef.current?.pause();
              } catch {
                // Ignore
              }
              setIsPlayingNow(false);
              onBack();
            }}
            aria-label="Буцах"
            className="h-9 w-9 rounded-full border border-black/18 bg-white text-[#141413] hover:border-[#912822] hover:text-[#912822] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <p className="text-sm sm:text-base font-bold text-[#141413] truncate">
            {selectedFrame.shortName}
          </p>

          <span className="tabular-nums text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-black/15 text-[#141413] shrink-0">
            {assignedCount}/{selectedFrame.discCount}
          </span>
        </div>
      </header>

      <main className="w-full max-w-[760px] mx-auto px-3.5 sm:px-6 pt-4 space-y-5">
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] w-[min(92vw,360px)] rounded-2xl bg-[#141413]/95 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-center shadow-xl"
          >
            {notice}
          </div>
        )}

        {/* 1) LARGE REAL FRAME PHOTO WITH BACKLIGHT GLOW & OVERLAID DISCS */}
        <section className="space-y-2">
          <div className="relative w-full mx-auto">
            {/* Warm backlight glow while playing */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-500 will-change-[opacity] ${
                isPlayingNow ? 'opacity-100 animate-backlight-pulse' : 'opacity-0'
              }`}
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,198,104,0.92) 0%, rgba(255,154,56,0.52) 48%, rgba(255,138,40,0.16) 70%, rgba(255,138,40,0) 86%)',
              }}
            />

            <div
              ref={frameBoxRef}
              style={{ aspectRatio: selectedFrame.aspectRatioCss }}
              className={`relative z-10 w-full select-none transition-shadow duration-500 ${
                isPlayingNow
                  ? 'shadow-[0_0_28px_rgba(255,180,76,0.72),0_18px_46px_rgba(0,0,0,0.28)]'
                  : 'shadow-[0_18px_42px_rgba(0,0,0,0.2)]'
              } ${activeDrag ? 'ring-2 ring-[#912822]/45' : ''}`}
            >
              <img
                src={selectedFrame.imageUrl}
                alt={selectedFrame.name}
                draggable={false}
                className="w-full h-full object-cover block pointer-events-none"
              />

              {/* Inner backing behind all discs */}
              <FrameInnerBackgroundLayer frame={selectedFrame} background={frameBackground} />

              {/* Big spinning vinyl disc (spins while playing) */}
              <div
                ref={bigDiscElRef}
                style={{
                  left: `${selectedFrame.bigDisc.cx}%`,
                  top: `${selectedFrame.bigDisc.cy}%`,
                  width: `${selectedFrame.bigDisc.width}%`,
                }}
                className={`absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden transition-transform duration-200 ${
                  hoverTarget === 'big' ? 'scale-105 ring-3 ring-[#912822]' : ''
                }`}
              >
                <VinylDiscPreview
                  labelImageUrl={bigDiscArt}
                  isPlaying={isPlayingNow}
                  sizeClass="w-full h-full"
                />
              </div>

              {/* Small discs overlaid on frame photo (ZERO text overlay) */}
              {selectedFrame.smallDiscs.map((spot, idx) => {
                const assigned = assignments[idx];
                const isHover = hoverTarget === idx;
                const isSelectedTarget = selectedSlot === idx;
                const isSnapping = snappingSlot === idx;

                return (
                  <div
                    key={`${selectedFrame.id}-slot-${idx}`}
                    ref={(el) => {
                      slotElsRef.current[idx] = el;
                    }}
                    style={{
                      left: `${spot.cx}%`,
                      top: `${spot.cy}%`,
                      width: `${spot.width}%`,
                    }}
                    className={`absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center transition-transform duration-200 ${
                      isHover
                        ? 'scale-112 z-20 ring-3 ring-[#912822]'
                        : isSelectedTarget
                          ? 'scale-105 z-20 ring-2 ring-[#912822]'
                          : activeDrag && !assigned
                            ? 'ring-2 ring-[#D99B3D]'
                            : ''
                    } ${isSnapping ? 'scale-110' : ''}`}
                  >
                    {assigned ? (
                      <>
                        <button
                          type="button"
                          onPointerDown={(e) => beginDiscDrag(e, assigned, idx, true)}
                          onClick={() => handleSmallDiscClick(idx)}
                          aria-label={assigned.title}
                          className="touch-none w-full h-full rounded-full overflow-hidden cursor-grab active:cursor-grabbing focus:outline-none"
                        >
                          <AssignedDiscArtwork
                            song={assigned}
                            uploadedCoverUrl={uploadedCoverUrl}
                          />
                        </button>
                        <button
                          type="button"
                          data-slot-remove="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSlot(idx);
                          }}
                          aria-label={`${assigned.title} устгах`}
                          className="absolute -top-1 -right-1 z-30 h-5 w-5 rounded-full bg-white hover:bg-[#FEE2E2] text-[#141413] hover:text-[#912822] border border-black/20 shadow flex items-center justify-center cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSmallDiscClick(idx)}
                        aria-label={`Хоосон диск ${idx + 1}`}
                        className="w-full h-full rounded-full overflow-hidden cursor-pointer focus:outline-none"
                      >
                        <BlankVinylDisc />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-center text-xs text-[#525250]">
            Дискээ чирж жааз руу оруулах эсвэл доорх дуунууд дээр товшино уу
          </p>
        </section>

        {/* 2) OFFICIAL EMBED ONLY (pre-loaded under frame for instant single-tap playback) / NATIVE <audio controls> FOR MP3 */}
        {showNativeMp3Audio && playingSong && (
          <section
            ref={mp3SectionRef}
            className="scroll-mt-20 rounded-2xl border border-black/10 bg-white p-3 shadow-sm space-y-2"
          >
            <p className="text-xs font-bold text-[#141413] truncate">{playingSong.title}</p>
            {playingSong.audioUrl ? (
              <audio
                key={playingSong.id}
                src={playingSong.audioUrl}
                controls
                autoPlay
                onPlay={() => setIsPlayingNow(true)}
                onPause={() => setIsPlayingNow(false)}
                onEnded={() => setIsPlayingNow(false)}
                className="w-full block"
              />
            ) : (
              <p className="text-xs text-[#6B6B68]">Энэ MP3 файлыг дахин оруулан тоглуулна уу.</p>
            )}
          </section>
        )}

        {activeSpotifyTrackId && (
          <section
            ref={embedSectionRef}
            data-spotify-embed="true"
            className="w-full scroll-mt-20 overflow-hidden rounded-2xl border border-black/12 shadow-md bg-[#121212] min-h-[152px]"
          >
            {embedMode === 'controller' ? (
              <div ref={embedHostRef} className="w-full h-[152px]" />
            ) : (
              <iframe
                key={`${activeSpotifyTrackId}-${playAttemptKey}`}
                title={activeSpotifyTitle}
                src={`${buildTrackEmbedUrl(activeSpotifyTrackId)}${userTappedPlay ? '&autoplay=1' : ''}`}
                width="100%"
                height="152"
                loading="eager"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="block w-full h-[152px] border-0 rounded-2xl"
              />
            )}
          </section>
        )}

        {/* 3) BACKING PICTURE — 'Арын зураг солих' (upload + presets + reset) */}
        <FrameBackgroundPicker value={frameBackground} onChange={onChangeFrameBackground} />

        {/* 4) SEARCH + MULTI-MP3 UPLOAD */}
        <section className="flex items-center gap-2 min-w-0">
          <div className="flex-1 min-w-0 h-11 rounded-full bg-white border border-black/14 px-3.5 flex items-center gap-2 focus-within:border-[#141413] transition-colors">
            <Search className="h-4 w-4 text-[#6B6B68] shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Дуу эсвэл уран бүтээлч хайх…"
              aria-label="Дуу хайх"
              className="w-full min-w-0 bg-transparent text-sm text-[#141413] placeholder:text-[#7A7A75] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Хайлт арилгах"
                className="h-6 w-6 rounded-full hover:bg-black/8 flex items-center justify-center text-[#525250] cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => mp3InputRef.current?.click()}
            className="h-11 px-3.5 sm:px-4 rounded-full bg-[#141413] hover:bg-[#912822] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>MP3</span>
          </button>
        </section>

        {/* 5) UPLOADED MP3 ROW ('Миний MP3') */}
        {filteredMp3s.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#141413]">Миний MP3</h2>
              <span className="text-[11px] font-medium text-[#6B6B68] tabular-nums">
                {filteredMp3s.length} {filteredMp3s.length > 1 ? '· →' : ''}
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 custom-scroll">
              {filteredMp3s.map((song) => {
                const isActive = isSameSong(playingSong, song);
                const assigned = isSongAssigned(song);
                return (
                  <article
                    key={song.id}
                    className="snap-start shrink-0 w-[134px] sm:w-[148px] flex flex-col items-center gap-2 rounded-2xl border border-black/10 bg-white p-2.5 shadow-xs"
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => beginDiscDrag(e, song, null, false)}
                      onClick={() => {
                        if (performance.now() < suppressClickUntilRef.current) return;
                        insertSongToFrame(song);
                      }}
                      className="relative w-full aspect-square p-0.5 cursor-grab active:cursor-grabbing focus:outline-none"
                    >
                      <RoundSongDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive && isPlayingNow}
                        selected={assigned}
                        active={isActive}
                      />
                    </button>

                    <p className="w-full text-[12.5px] font-bold text-[#141413] leading-snug text-center line-clamp-2 break-words min-h-[2.4em]">
                      {song.title}
                    </p>

                    <div className="w-full flex items-center justify-center gap-1.5 mt-auto">
                      <button
                        type="button"
                        onClick={() => startSongPlayback(song)}
                        aria-label={`${song.title} тоглуулах`}
                        className="h-8 w-8 rounded-full bg-[#141413] hover:bg-[#912822] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      >
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingVinylSong(song)}
                        aria-label="Зураг тохируулах"
                        className="h-8 w-8 rounded-full border border-black/14 bg-[#F7F5F0] text-[#141413] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMp3(song.id)}
                        aria-label="Устгах"
                        className="h-8 w-8 rounded-full border border-black/14 bg-[#F7F5F0] hover:bg-[#FEE2E2] hover:text-[#912822] text-[#525250] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 6) ALL 27 MONGOLIAN SONGS GROUPED BY ARTIST, SIDEWAYS-SCROLLING ROWS */}
        {artistGroups.length === 0 && filteredMp3s.length === 0 ? (
          <div className="rounded-2xl border border-black/10 bg-white p-6 text-center space-y-1.5">
            <p className="text-sm font-bold text-[#141413]">“{searchQuery}” олдсонгүй</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold text-[#912822] hover:underline cursor-pointer"
            >
              Бүгдийг харах
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {artistGroups.map((group) => (
              <section key={group.artist} className="space-y-2.5 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-[#141413] break-words">
                    {group.artist}
                  </h2>
                  <span className="text-[11px] font-medium text-[#6B6B68] tabular-nums shrink-0 whitespace-nowrap">
                    {group.songs.length} дуу{group.songs.length > 1 ? ' · →' : ''}
                  </span>
                </div>

                <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 custom-scroll">
                  {group.songs.map((song) => {
                    const isActive = isSameSong(playingSong, song);
                    const assigned = isSongAssigned(song);
                    return (
                      <article
                        key={song.id}
                        className="snap-start shrink-0 w-[134px] sm:w-[148px] flex flex-col items-center gap-2 rounded-2xl border border-black/10 bg-white p-2.5 shadow-xs hover:border-black/25 transition-colors"
                      >
                        <button
                          type="button"
                          onPointerDown={(e) => beginDiscDrag(e, song, null, false)}
                          onClick={() => {
                            if (performance.now() < suppressClickUntilRef.current) return;
                            insertSongToFrame(song);
                          }}
                          className="relative w-full aspect-square p-0.5 cursor-grab active:cursor-grabbing focus:outline-none transition-transform active:scale-95"
                        >
                          <RoundSongDisc
                            song={song}
                            artworkUrl={resolveArtwork(song)}
                            spinning={isActive && isPlayingNow}
                            selected={assigned}
                            active={isActive}
                          />
                        </button>

                        <p className="w-full text-[12.5px] font-bold text-[#141413] leading-snug text-center line-clamp-2 break-words min-h-[2.4em]">
                          {song.title}
                        </p>

                        <button
                          type="button"
                          onClick={() => startSongPlayback(song)}
                          aria-label={`${song.title} тоглуулах`}
                          className={`mt-auto h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                            isActive && isPlayingNow
                              ? 'bg-[#912822] text-white'
                              : 'bg-[#141413] hover:bg-[#912822] text-white'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Optional Vinyl Center Label Editor for uploaded MP3 discs */}
      {editingVinylSong && (
        <VinylLabelEditorModal
          song={editingVinylSong}
          isPlaying={isSameSong(playingSong, editingVinylSong) && isPlayingNow}
          onTogglePlay={() => startSongPlayback(editingVinylSong)}
          onClose={() => setEditingVinylSong(null)}
          onAddToFrame={(song, label) => {
            insertSongToFrame(song, label);
            setEditingVinylSong(null);
          }}
        />
      )}
    </div>
  );
}
