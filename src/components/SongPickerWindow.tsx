import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Disc3,
  GripVertical,
  ImagePlus,
  Lightbulb,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BLUE_VINYL_DISC_URL,
  buildWaveform,
  formatDuration,
  MONGOLIAN_PLAYLISTS,
  MONGOLIAN_SONGS,
} from '../data/catalog';
import { DiscAssignments, FrameBackgroundState, FrameProduct, Playlist, Song, SpotifySession, StudioSource } from '../types';
import {
  buildSpotifyEmbedUrl,
  clearSpotifySession,
  fetchSpotifyLibrary,
  fetchSpotifyPlaylistTracks,
  fetchSpotifyRecentlyPlayed,
  fetchSpotifySavedTracks,
  refreshSpotifySession,
  searchSpotifyTracks,
} from '../utils/spotifyAuth';
import { AlbumSleeve } from './AlbumSleeve';
import { FrameBackgroundPicker } from './FrameBackgroundPicker';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';
import { SpotifyConnectPanel } from './SpotifyConnectPanel';
import { AssignedDiscArtwork, BlankVinylDisc, VinylDiscPreview } from './VinylDiscPreview';
import { CustomLabelData, VinylLabelEditorModal } from './VinylLabelEditorModal';

const CATEGORIES = [
  { id: 'all', label: 'Бүгд' },
  { id: 'Поп', label: 'Поп' },
  { id: 'Рок', label: 'Рок' },
  { id: 'Инди', label: 'Инди рок' },
  { id: 'баллад', label: 'Баллад' },
  { id: 'Хип хоп', label: 'Хип хоп' },
  { id: 'mp3', label: 'Миний MP3' },
];

const SONG_WINDOW_PREFS_KEY = 'vinyl_frame_song_window_prefs_v1';

type SongWindowStep = 'choose' | 'studio';
type DropTarget = 'big' | number | null;

interface DragState {
  song: Song;
  pointerId: number;
}

interface SongWindowPrefs {
  step: SongWindowStep;
  chosenSource: StudioSource;
  activeCategory: string;
  searchQuery: string;
  selectedPlaylistId: string | null;
  showSpotifySetup: boolean;
  uploadedSongs: Song[];
  currentSong: Song | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffleOn: boolean;
  repeatOn: boolean;
  manualLightOn: boolean;
}

function isValidSongRecord(value: unknown): value is Song {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Song>;
  return (
    typeof s.id === 'string' &&
    s.id.length > 0 &&
    typeof s.title === 'string' &&
    typeof s.artist === 'string' &&
    typeof s.source === 'string' &&
    Array.isArray(s.waveform) &&
    s.waveform.length > 0
  );
}

function sanitizeReloadSong(value: unknown): Song | null {
  if (!isValidSongRecord(value)) return null;
  if (value.audioUrl && value.audioUrl.startsWith('blob:')) {
    const copy = { ...value };
    delete copy.audioUrl;
    return copy;
  }
  return value;
}

function loadPrefs(): Partial<SongWindowPrefs> {
  try {
    const raw = localStorage.getItem(SONG_WINDOW_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const step: SongWindowStep = parsed.step === 'studio' ? 'studio' : 'choose';
    const chosenSource: StudioSource =
      parsed.chosenSource === 'spotify' || parsed.chosenSource === 'mp3'
        ? parsed.chosenSource
        : 'demo';
    const uploadedSongs = Array.isArray(parsed.uploadedSongs)
      ? parsed.uploadedSongs
          .map((item) => sanitizeReloadSong(item))
          .filter((s): s is Song => s !== null)
      : [];
    const currentSong = sanitizeReloadSong(parsed.currentSong);
    const duration =
      typeof parsed.duration === 'number' && Number.isFinite(parsed.duration) && parsed.duration > 0
        ? parsed.duration
        : currentSong?.source === 'demo'
          ? 30
          : currentSong?.durationSec || 30;
    const currentTime =
      typeof parsed.currentTime === 'number' &&
      Number.isFinite(parsed.currentTime) &&
      parsed.currentTime >= 0
        ? Math.min(parsed.currentTime, duration)
        : 0;
    return {
      step,
      chosenSource,
      activeCategory: typeof parsed.activeCategory === 'string' ? parsed.activeCategory : 'all',
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      selectedPlaylistId:
        typeof parsed.selectedPlaylistId === 'string' ? parsed.selectedPlaylistId : null,
      showSpotifySetup: Boolean(parsed.showSpotifySetup),
      uploadedSongs,
      currentSong,
      isPlaying: Boolean(parsed.isPlaying && currentSong),
      currentTime,
      duration,
      shuffleOn: Boolean(parsed.shuffleOn),
      repeatOn: Boolean(parsed.repeatOn),
      manualLightOn: Boolean(parsed.manualLightOn),
    };
  } catch {
    return {};
  }
}

function VinylDiscObject({
  song,
  coverUrl,
  sizeClass = 'w-[76px] h-[76px]',
  className = '',
}: {
  song: Song;
  coverUrl?: string;
  sizeClass?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-full aspect-square shrink-0 select-none flex items-center justify-center shadow-[0_12px_28px_rgba(0,0,0,0.38)] ${sizeClass} ${className}`}
      style={{
        background:
          'repeating-radial-gradient(circle at center, #111113 0px, #111113 2px, #242428 2.8px, #141416 4px)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'conic-gradient(from 35deg, rgba(255,255,255,0.16) 0deg, transparent 55deg, rgba(255,255,255,0.08) 190deg, transparent 250deg)',
        }}
      />
      <div
        className="relative z-10 w-[56%] h-[56%] rounded-full overflow-hidden flex items-center justify-center border border-black/35 shadow-inner"
        style={
          coverUrl
            ? undefined
            : {
                background:
                  'radial-gradient(circle at 32% 28%, #3B82D6 0%, #2467B5 52%, #184A85 100%)',
              }
        }
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={song.title}
            draggable={false}
            className="w-full h-full object-cover pointer-events-none"
          />
        ) : (
          <span className="px-1 text-[8px] font-bold leading-[1.05] text-white text-center line-clamp-2 drop-shadow-sm">
            {song.title}
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute w-[14%] h-[14%] rounded-full bg-[#111113]/85 ring-1 ring-white/50"
        />
      </div>
    </div>
  );
}

interface SongPickerWindowProps {
  selectedFrame: FrameProduct;
  assignments: DiscAssignments;
  onUpdateAssignments: (next: DiscAssignments) => void;
  uploadedCoverUrl: string | null;
  onUploadCoverUrl: (url: string | null) => void;
  frameBackground: FrameBackgroundState;
  onChangeFrameBackground: (next: FrameBackgroundState) => void;
  spotifySession: SpotifySession | null;
  onSpotifySessionUpdated: (session: SpotifySession) => void;
  onSpotifySessionCleared: () => void;
  spotifyAuthError: string | null;
  onBack: () => void;
}

export function SongPickerWindow({
  selectedFrame,
  assignments,
  onUpdateAssignments,
  uploadedCoverUrl,
  onUploadCoverUrl,
  frameBackground,
  onChangeFrameBackground,
  spotifySession,
  onSpotifySessionUpdated,
  onSpotifySessionCleared,
  spotifyAuthError,
  onBack,
}: SongPickerWindowProps) {
  const initialPrefsRef = useRef<Partial<SongWindowPrefs> | null>(null);
  if (initialPrefsRef.current === null) {
    initialPrefsRef.current = loadPrefs();
  }
  const initialPrefs = initialPrefsRef.current;

  const [step, setStep] = useState<SongWindowStep>(
    spotifySession || spotifyAuthError ? 'studio' : initialPrefs.step ?? 'choose'
  );
  const [chosenSource, setChosenSource] = useState<StudioSource>(
    spotifySession ? 'spotify' : initialPrefs.chosenSource ?? 'demo'
  );
  const [showSpotifySetup, setShowSpotifySetup] = useState(
    Boolean(initialPrefs.showSpotifySetup || spotifyAuthError)
  );
  const [activeCategory, setActiveCategory] = useState<string>(
    initialPrefs.activeCategory ?? 'all'
  );
  const [searchQuery, setSearchQuery] = useState(initialPrefs.searchQuery ?? '');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    initialPrefs.selectedPlaylistId ?? null
  );
  const [useSpotifyMode, setUseSpotifyMode] = useState(
    Boolean(spotifySession && (initialPrefs.chosenSource === 'spotify' || !initialPrefs.chosenSource))
  );

  // Uploads & status
  const [uploadedSongs, setUploadedSongs] = useState<Song[]>(initialPrefs.uploadedSongs ?? []);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [editingVinylSong, setEditingVinylSong] = useState<Song | null>(null);

  // Player state (big disc + backlight)
  const [currentSong, setCurrentSong] = useState<Song | null>(initialPrefs.currentSong ?? null);
  const [isPlaying, setIsPlaying] = useState(Boolean(initialPrefs.isPlaying));
  const [currentTime, setCurrentTime] = useState(initialPrefs.currentTime ?? 0);
  const [duration, setDuration] = useState(initialPrefs.duration ?? 30);
  const [shuffleOn, setShuffleOn] = useState(Boolean(initialPrefs.shuffleOn));
  const [repeatOn, setRepeatOn] = useState(Boolean(initialPrefs.repeatOn));
  const [manualLightOn, setManualLightOn] = useState(Boolean(initialPrefs.manualLightOn));

  // Snap disc animation feedback & drag/tap fallback
  const [snappingSlot, setSnappingSlot] = useState<number | null>(null);
  const [selectedDiscIndex, setSelectedDiscIndex] = useState<number | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverTarget, setHoverTarget] = useState<DropTarget>(null);
  const hoverTargetRef = useRef<DropTarget>(null);

  // Spotify data (4 account tabs: recent / playlists / saved / search)
  const [spotifyTab, setSpotifyTab] = useState<'recent' | 'playlists' | 'saved' | 'search'>('recent');
  const [spotifyResults, setSpotifyResults] = useState<Song[]>([]);
  const [spotifyRecent, setSpotifyRecent] = useState<Song[]>([]);
  const [spotifySaved, setSpotifySaved] = useState<Song[]>([]);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<Playlist[]>([]);
  const [spotifyPlaylistTracks, setSpotifyPlaylistTracks] = useState<Song[]>([]);
  const [spotifyLoading, setSpotifyLoading] = useState(false);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);
  const [spotifyReconnectMessage, setSpotifyReconnectMessage] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const frameAnchorRef = useRef<HTMLDivElement | null>(null);
  const dragChipRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const autoScrollRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const bigDiscElRef = useRef<HTMLButtonElement | null>(null);
  const smallDiscElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const playbackTimeRef = useRef(initialPrefs.currentTime ?? 0);
  const durationRef = useRef(initialPrefs.duration ?? 30);
  const repeatOnRef = useRef(Boolean(initialPrefs.repeatOn));
  const usesRealAudioRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const assignmentsRef = useRef<DiscAssignments>(assignments);
  const frameRef = useRef<FrameProduct>(selectedFrame);
  const playSongRef = useRef<(song: Song) => void>(() => {});
  const assignSongRef = useRef<(song: Song, discIndex: number) => void>(() => {});
  const showNoticeRef = useRef<(msg: string) => void>(() => {});

  const isLightOn = manualLightOn || (isPlaying && Boolean(currentSong));

  useEffect(() => {
    assignmentsRef.current = assignments;
  }, [assignments]);

  useEffect(() => {
    frameRef.current = selectedFrame;
    if (selectedDiscIndex !== null && selectedDiscIndex >= selectedFrame.discCount) {
      setSelectedDiscIndex(null);
    }
  }, [selectedFrame, selectedDiscIndex]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    repeatOnRef.current = repeatOn;
  }, [repeatOn]);

  // Persist song window state immediately to localStorage
  useEffect(() => {
    try {
      const snapshot: SongWindowPrefs = {
        step,
        chosenSource,
        activeCategory,
        searchQuery,
        selectedPlaylistId,
        showSpotifySetup,
        uploadedSongs: uploadedSongs
          .map((s) => sanitizeReloadSong(s))
          .filter((s): s is Song => s !== null),
        currentSong: sanitizeReloadSong(currentSong),
        isPlaying,
        currentTime,
        duration,
        shuffleOn,
        repeatOn,
        manualLightOn,
      };
      localStorage.setItem(SONG_WINDOW_PREFS_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors
    }
  }, [
    step,
    chosenSource,
    activeCategory,
    searchQuery,
    selectedPlaylistId,
    showSpotifySetup,
    uploadedSongs,
    currentSong,
    isPlaying,
    currentTime,
    duration,
    shuffleOn,
    repeatOn,
    manualLightOn,
  ]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setStatusNotice(null), 3200);
  };
  showNoticeRef.current = showNotice;

  // Helper that refreshes expired Spotify access token once before forcing reconnect
  const runWithSpotifyToken = async <T,>(
    session: SpotifySession,
    operation: (token: string) => Promise<T>
  ): Promise<T> => {
    let activeSession = session;
    if (Date.now() >= session.expiresAt) {
      const refreshed = await refreshSpotifySession(session);
      if (!refreshed) {
        clearSpotifySession();
        onSpotifySessionCleared();
        setUseSpotifyMode(false);
        setShowSpotifySetup(true);
        setSpotifyReconnectMessage('Spotify холболтын хугацаа дууссан байна. Дахин холбогдоно уу.');
        throw new Error('SPOTIFY_UNAUTHORIZED');
      }
      activeSession = refreshed;
      onSpotifySessionUpdated(refreshed);
    }

    try {
      return await operation(activeSession.accessToken);
    } catch (err) {
      if (err instanceof Error && err.message === 'SPOTIFY_UNAUTHORIZED') {
        const refreshed = await refreshSpotifySession(activeSession);
        if (refreshed) {
          onSpotifySessionUpdated(refreshed);
          return await operation(refreshed.accessToken);
        }
        clearSpotifySession();
        onSpotifySessionCleared();
        setUseSpotifyMode(false);
        setShowSpotifySetup(true);
        setSpotifyReconnectMessage('Spotify холболтын хугацаа дууссан байна. Дахин холбогдоно уу.');
      }
      throw err;
    }
  };
  const runWithSpotifyTokenRef = useRef(runWithSpotifyToken);
  runWithSpotifyTokenRef.current = runWithSpotifyToken;

  // Spotify account data fetch (playlists + recently played + saved tracks)
  useEffect(() => {
    if (!spotifySession) {
      setSpotifyPlaylists([]);
      setSpotifyResults([]);
      setSpotifyRecent([]);
      setSpotifySaved([]);
      setSpotifyPlaylistTracks([]);
      setUseSpotifyMode(false);
      return;
    }
    setSpotifyReconnectMessage(null);
    let cancelled = false;
    setSpotifyLoading(true);
    Promise.allSettled([
      runWithSpotifyTokenRef.current(spotifySession, (token) => fetchSpotifyLibrary(token)),
      runWithSpotifyTokenRef.current(spotifySession, (token) => fetchSpotifyRecentlyPlayed(token)),
      runWithSpotifyTokenRef.current(spotifySession, (token) => fetchSpotifySavedTracks(token)),
    ])
      .then(([libRes, recentRes, savedRes]) => {
        if (cancelled) return;
        let hasError = false;
        if (libRes.status === 'fulfilled') setSpotifyPlaylists(libRes.value.playlists);
        else if (!(libRes.reason instanceof Error && libRes.reason.message === 'SPOTIFY_UNAUTHORIZED')) hasError = true;

        if (recentRes.status === 'fulfilled') setSpotifyRecent(recentRes.value);
        else if (!(recentRes.reason instanceof Error && recentRes.reason.message === 'SPOTIFY_UNAUTHORIZED')) hasError = true;

        if (savedRes.status === 'fulfilled') setSpotifySaved(savedRes.value);
        else if (!(savedRes.reason instanceof Error && savedRes.reason.message === 'SPOTIFY_UNAUTHORIZED')) hasError = true;

        setSpotifyError(hasError ? 'Spotify-ийн зарим мэдээллийг ачааллаж чадсангүй.' : null);
        if (chosenSource === 'spotify') setUseSpotifyMode(true);
      })
      .finally(() => {
        if (!cancelled) setSpotifyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [spotifySession, chosenSource]);

  useEffect(() => {
    if (!spotifySession || !useSpotifyMode || spotifyTab !== 'search' || !searchQuery.trim()) return;
    const handle = window.setTimeout(() => {
      setSpotifyLoading(true);
      setSpotifyError(null);
      runWithSpotifyTokenRef
        .current(spotifySession, (token) => searchSpotifyTracks(token, searchQuery))
        .then((tracks) => setSpotifyResults(tracks))
        .catch((err) => {
          if (!(err instanceof Error && err.message === 'SPOTIFY_UNAUTHORIZED')) {
            setSpotifyError('Spotify хайлт амжилтгүй боллоо.');
          }
        })
        .finally(() => setSpotifyLoading(false));
    }, 350);
    return () => window.clearTimeout(handle);
  }, [searchQuery, spotifySession, useSpotifyMode, spotifyTab]);

  const usesRealAudio = Boolean(currentSong?.audioUrl);
  usesRealAudioRef.current = usesRealAudio;

  // Safe audio / silent 30s demo playback engine
  useEffect(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!currentSong || !isPlaying) {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore
        }
      }
      return;
    }
    if (usesRealAudio && audioRef.current) {
      try {
        if (currentSong.audioUrl && audioRef.current.src !== currentSong.audioUrl) {
          audioRef.current.src = currentSong.audioUrl;
        }
        const p = audioRef.current.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => setIsPlaying(false));
        }
      } catch {
        setIsPlaying(false);
      }
    } else if (currentSong.source === 'spotify' && currentSong.spotifyTrackId) {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore
        }
      }
    } else {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore
        }
      }
      const maxSec = currentSong.source === 'demo' ? 30 : Math.max(1, durationRef.current);
      timerRef.current = window.setInterval(() => {
        const nextTime = playbackTimeRef.current + 0.5;
        if (nextTime >= maxSec) {
          if (repeatOnRef.current) {
            playbackTimeRef.current = 0;
            setCurrentTime(0);
          } else {
            if (timerRef.current) {
              window.clearInterval(timerRef.current);
              timerRef.current = null;
            }
            playbackTimeRef.current = 0;
            setCurrentTime(0);
            setIsPlaying(false);
          }
        } else {
          playbackTimeRef.current = nextTime;
          setCurrentTime(nextTime);
        }
      }, 500);
    }
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, currentSong?.id, currentSong?.audioUrl, currentSong?.source, usesRealAudio]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      if (autoScrollRef.current) window.cancelAnimationFrame(autoScrollRef.current);
    };
  }, []);

  const detectDropTarget = (clientX: number, clientY: number): DropTarget => {
    const bigEl = bigDiscElRef.current;
    if (bigEl) {
      const r = bigEl.getBoundingClientRect();
      if (
        Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2)) <=
        r.width / 2 + 12
      ) {
        return 'big';
      }
    }
    const count = frameRef.current.smallDiscs.length;
    for (let i = 0; i < count; i++) {
      const el = smallDiscElsRef.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (
        Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2)) <=
        r.width / 2 + 10
      ) {
        return i;
      }
    }
    return null;
  };

  useEffect(() => {
    if (!dragState) return;

    const updateChip = (x: number, y: number) => {
      if (dragChipRef.current) {
        dragChipRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      }
    };

    const updateHover = (hit: DropTarget) => {
      if (hoverTargetRef.current !== hit) {
        hoverTargetRef.current = hit;
        setHoverTarget(hit);
      }
    };

    updateChip(pointerPosRef.current.x, pointerPosRef.current.y);

    const runAutoScroll = () => {
      const y = pointerPosRef.current.y;
      if (y < 90) window.scrollBy(0, -10);
      else if (y > window.innerHeight - 90) window.scrollBy(0, 10);
      updateHover(detectDropTarget(pointerPosRef.current.x, pointerPosRef.current.y));
      autoScrollRef.current = window.requestAnimationFrame(runAutoScroll);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      if (e.cancelable) e.preventDefault();
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      updateChip(e.clientX, e.clientY);
      updateHover(detectDropTarget(e.clientX, e.clientY));
    };

    const onEnd = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const target = detectDropTarget(e.clientX, e.clientY) ?? hoverTargetRef.current;
      const song = dragState.song;
      if (e.type === 'pointerup') {
        if (target === 'big') {
          suppressClickUntilRef.current = performance.now() + 400;
          playSongRef.current(song);
          showNoticeRef.current(`Том диск дээр "${song.title}" тоглож эхэллээ`);
        } else if (typeof target === 'number') {
          suppressClickUntilRef.current = performance.now() + 400;
          assignSongRef.current(song, target);
        }
      }
      setDragState(null);
      hoverTargetRef.current = null;
      setHoverTarget(null);
    };

    autoScrollRef.current = window.requestAnimationFrame(runAutoScroll);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      if (autoScrollRef.current) window.cancelAnimationFrame(autoScrollRef.current);
      autoScrollRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [dragState]);

  const startDragSong = (e: React.PointerEvent, song: Song) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    pointerPosRef.current = { x: e.clientX, y: e.clientY };
    const hit = detectDropTarget(e.clientX, e.clientY);
    hoverTargetRef.current = hit;
    setHoverTarget(hit);
    setDragState({ song, pointerId: e.pointerId });
  };

  const playSongOnBigDisc = (song: Song) => {
    const nextDuration = song.source === 'demo' ? 30 : Math.max(1, song.durationSec || 180);
    playbackTimeRef.current = 0;
    durationRef.current = nextDuration;
    setCurrentSong(song);
    setCurrentTime(0);
    setDuration(nextDuration);
    if (song.source === 'spotify' && !song.audioUrl && song.spotifyTrackId) {
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
    if (audioRef.current && song.audioUrl) {
      try {
        if (audioRef.current.src !== song.audioUrl) {
          audioRef.current.src = song.audioUrl;
        }
        if (audioRef.current.readyState >= 1) {
          audioRef.current.currentTime = 0;
        }
      } catch {
        // Ignore
      }
    }
  };
  playSongRef.current = playSongOnBigDisc;

  const triggerSnapFeedback = (idx: number) => {
    setSnappingSlot(idx);
    if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    snapTimerRef.current = window.setTimeout(() => setSnappingSlot(null), 650);
  };

  const assignSongToSmallDisc = (song: Song, discIndex: number) => {
    const next: DiscAssignments = {
      ...assignmentsRef.current,
      [discIndex]: song,
    };
    onUpdateAssignments(next);
    setSelectedDiscIndex(null);
    triggerSnapFeedback(discIndex);
    showNotice(`#${discIndex + 1} дискэнд "${song.title}" оноолоо`);
  };
  assignSongRef.current = assignSongToSmallDisc;

  const assignSongToNextEmptySpot = (song: Song) => {
    const count = selectedFrame.discCount;
    let targetIdx = -1;
    if (selectedDiscIndex !== null && selectedDiscIndex < count) {
      targetIdx = selectedDiscIndex;
    } else {
      for (let i = 0; i < count; i++) {
        if (!assignments[i]) {
          targetIdx = i;
          break;
        }
      }
    }
    if (targetIdx === -1) {
      showNotice(`Бүх ${count} диск дүүрсэн байна — × дарж суллана уу`);
      return;
    }
    assignSongToSmallDisc(song, targetIdx);
    frameAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const removeSmallDisc = (discIndex: number) => {
    const next: DiscAssignments = { ...assignmentsRef.current };
    delete next[discIndex];
    onUpdateAssignments(next);
    showNotice(`#${discIndex + 1} дискийг цэвэрлэлээ`);
  };

  const handleBigDiscClick = () => {
    if (performance.now() < suppressClickUntilRef.current) return;
    if (!currentSong) {
      const first =
        Object.values(assignments).find(Boolean) || uploadedSongs[0] || MONGOLIAN_SONGS[0];
      if (first) playSongOnBigDisc(first);
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleSmallDiscClick = (idx: number) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    const existing = assignments[idx];
    if (existing) {
      if (currentSong?.id === existing.id) {
        setIsPlaying((p) => !p);
      } else {
        playSongOnBigDisc(existing);
      }
      return;
    }
    if (selectedDiscIndex === idx) {
      setSelectedDiscIndex(null);
      return;
    }
    if (currentSong) {
      assignSongToSmallDisc(currentSong, idx);
      return;
    }
    setSelectedDiscIndex(idx);
    showNotice(`#${idx + 1} диск сонголоо — доороос дуугаа товшино уу`);
  };

  const handleSongTap = (song: Song) => {
    if (selectedDiscIndex !== null) {
      assignSongToSmallDisc(song, selectedDiscIndex);
      playSongOnBigDisc(song);
      return;
    }
    if (currentSong?.id === song.id) {
      setIsPlaying((p) => !p);
      return;
    }
    playSongOnBigDisc(song);
  };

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
      setChosenSource('mp3');
      setUseSpotifyMode(false);
      setActiveCategory('mp3');
      setSelectedPlaylistId(null);
      setStep('studio');
      playSongOnBigDisc(newSongs[0]);
      showNotice(
        newSongs.length === 1
          ? `MP3 нэмэгдлээ: "${newSongs[0].title}"`
          : `${newSongs.length} MP3 дуу нэмэгдлээ`
      );
    });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCoverUrl(reader.result);
        setStep('studio');
        showNotice('Зураг дискүүд болон тоглуулагчид тохирлоо');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSeek = (ratio: number) => {
    if (!currentSong) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const target = clamped * duration;
    playbackTimeRef.current = target;
    setCurrentTime(target);
    if (usesRealAudio && audioRef.current) {
      try {
        audioRef.current.currentTime = target;
      } catch {
        // Ignore
      }
    }
  };

  const allLocalSongs = useMemo(
    () => [...uploadedSongs, ...MONGOLIAN_SONGS],
    [uploadedSongs]
  );

  const visiblePlaylists = useMemo(
    () => (useSpotifyMode && spotifySession ? spotifyPlaylists : MONGOLIAN_PLAYLISTS),
    [useSpotifyMode, spotifySession, spotifyPlaylists]
  );

  const filteredSongs = useMemo(() => {
    if (useSpotifyMode && spotifySession) {
      if (spotifyTab === 'recent') return spotifyRecent;
      if (spotifyTab === 'saved') return spotifySaved;
      if (spotifyTab === 'playlists') return spotifyPlaylistTracks;
      return spotifyResults;
    }

    let base: Song[] = activeCategory === 'mp3' ? uploadedSongs : allLocalSongs;

    if (activeCategory !== 'all' && activeCategory !== 'mp3') {
      base = base.filter((s) =>
        s.genre.toLowerCase().includes(activeCategory.toLowerCase())
      );
    }
    if (selectedPlaylistId) {
      const pl = MONGOLIAN_PLAYLISTS.find((p) => p.id === selectedPlaylistId);
      if (pl) base = base.filter((s) => pl.songIds.includes(s.id));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          s.genre.toLowerCase().includes(q)
      );
    }
    return base;
  }, [
    useSpotifyMode,
    spotifySession,
    spotifyTab,
    spotifyRecent,
    spotifySaved,
    spotifyPlaylistTracks,
    spotifyResults,
    activeCategory,
    uploadedSongs,
    allLocalSongs,
    selectedPlaylistId,
    searchQuery,
  ]);

  const collectionCards = useMemo(
    () => (allLocalSongs.length > 0 ? allLocalSongs.slice(0, 12) : MONGOLIAN_SONGS),
    [allLocalSongs]
  );

  const handlePrevTrack = () => {
    const pool = filteredSongs.length > 0 ? filteredSongs : allLocalSongs;
    if (!pool.length) return;
    if (!currentSong) {
      playSongOnBigDisc(pool[0]);
      return;
    }
    const idx = pool.findIndex((s) => s.id === currentSong.id);
    playSongOnBigDisc(pool[idx <= 0 ? pool.length - 1 : idx - 1]);
  };

  const handleNextTrack = () => {
    const pool = filteredSongs.length > 0 ? filteredSongs : allLocalSongs;
    if (!pool.length) return;
    if (!currentSong) {
      playSongOnBigDisc(pool[0]);
      return;
    }
    if (shuffleOn && pool.length > 1) {
      const candidates = pool.filter((s) => s.id !== currentSong.id);
      playSongOnBigDisc(candidates[Math.floor(Math.random() * candidates.length)]);
      return;
    }
    const idx = pool.findIndex((s) => s.id === currentSong.id);
    playSongOnBigDisc(pool[(idx + 1) % pool.length]);
  };

  const handlePlayPlaylist = async (pl: Playlist) => {
    if (pl.isSpotify && spotifySession) {
      setSpotifyLoading(true);
      setSpotifyError(null);
      try {
        const tracks = await runWithSpotifyToken(spotifySession, (token) =>
          fetchSpotifyPlaylistTracks(token, pl.id)
        );
        setSpotifyPlaylistTracks(tracks);
        setSelectedPlaylistId(pl.id);
        setUseSpotifyMode(true);
        setSpotifyTab('playlists');
        if (tracks[0]) playSongOnBigDisc(tracks[0]);
      } catch (err) {
        if (!(err instanceof Error && err.message === 'SPOTIFY_UNAUTHORIZED')) {
          setSpotifyError('Плейлист уншиж чадсангүй.');
        }
      } finally {
        setSpotifyLoading(false);
      }
      return;
    }
    setChosenSource('demo');
    setUseSpotifyMode(false);
    setActiveCategory('all');
    setSelectedPlaylistId((prev) => (prev === pl.id ? null : pl.id));
    const first = MONGOLIAN_SONGS.find((s) => s.id === pl.songIds[0]);
    if (first) playSongOnBigDisc(first);
  };

  const assignedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < selectedFrame.discCount; i++) {
      if (assignments[i]) count++;
    }
    return count;
  }, [assignments, selectedFrame.discCount]);

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const waveBars = (
    Array.isArray(currentSong?.waveform) && currentSong.waveform.length > 0
      ? currentSong.waveform
      : MONGOLIAN_SONGS[0].waveform
  ).slice(0, 36);

  const resolveCover = (song: Song | null): string | undefined => {
    if (uploadedCoverUrl) return uploadedCoverUrl;
    return song?.artworkUrl;
  };

  const isCurrentAssigned = currentSong
    ? Object.values(assignments).some((s) => s?.id === currentSong.id)
    : false;

  // Clean ENTRY CHOICE SCREEN (two big single-column choices, back button + title only)
  if (step === 'choose') {
    return (
      <div className="min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] font-sans overflow-x-clip flex flex-col">
        <header className="w-full bg-[#F2EFE9] border-b border-black/10">
          <div className="max-w-[560px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/18 bg-white px-3.5 py-1.5 text-sm font-semibold text-[#141413] hover:border-[#912822] hover:text-[#912822] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Буцах</span>
            </button>

            <h1 className="text-base sm:text-lg font-bold text-[#141413] truncate">
              Дуу сонгох
            </h1>

            <span className="w-[78px] shrink-0" aria-hidden="true" />
          </div>
        </header>

        <main className="flex-1 w-full max-w-[560px] mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col justify-center space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#912822]">{selectedFrame.name}</p>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-[#141413]">
              Эх үүсвэрээ сонгоно уу
            </h2>
            <p className="text-sm text-[#525250] leading-relaxed">
              Дуунуудаа хэрхэн нэмэхээ сонгоод жаазныхаа {selectedFrame.discCount} жижиг дискэнд онооно уу.
            </p>
          </div>

          <div className="space-y-3.5 pt-2">
            {/* Choice 1: Spotify connect */}
            <button
              type="button"
              onClick={() => {
                setChosenSource('spotify');
                setShowSpotifySetup(true);
                setUseSpotifyMode(Boolean(spotifySession));
                setStep('studio');
              }}
              className="w-full rounded-2xl border border-black/12 bg-white hover:border-[#1DB954] p-5 sm:p-6 text-left shadow-sm transition-colors cursor-pointer flex items-start gap-4"
            >
              <span className="h-12 w-12 rounded-2xl bg-[#1DB954] text-[#141413] flex items-center justify-center shrink-0">
                <Disc3 className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-lg font-bold text-[#141413]">Spotify account-аар холбох</p>
                <p className="text-sm text-[#525250] leading-relaxed">
                  Өөрийн Spotify бүртгэлээс дуу, плейлистээ хайж жаазны дискүүдэд онооно.
                </p>
              </div>
            </button>

            {/* Choice 2: MP3 + picture upload */}
            <button
              type="button"
              onClick={() => {
                setChosenSource('mp3');
                setShowSpotifySetup(false);
                setUseSpotifyMode(false);
                setActiveCategory('all');
                setStep('studio');
              }}
              className="w-full rounded-2xl border border-black/12 bg-white hover:border-[#912822] p-5 sm:p-6 text-left shadow-sm transition-colors cursor-pointer flex items-start gap-4"
            >
              <span className="h-12 w-12 rounded-2xl bg-[#912822] text-white flex items-center justify-center shrink-0">
                <Upload className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-lg font-bold text-[#141413]">MP3 + зургаа оруулах</p>
                <p className="text-sm text-[#525250] leading-relaxed">
                  Өөрийн MP3 дуу, дуртай зургаа оруулж диск бүрийн ковер болон ая болгон тоглуулна.
                </p>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setChosenSource('demo');
              setShowSpotifySetup(false);
              setUseSpotifyMode(false);
              setStep('studio');
            }}
            className="w-full text-center text-sm font-semibold text-[#525250] hover:text-[#141413] py-2 cursor-pointer"
          >
            Демо жагсаалтаар шууд турших
          </button>
        </main>
      </div>
    );
  }

  // FULL-SCREEN SONG CUSTOMIZER WINDOW (single column, readable font, no left rail)
  return (
    <div
      className={`min-h-[100svh] w-full bg-[#EAEAE7] text-[#141413] font-sans overflow-x-clip flex flex-col ${
        currentSong ? 'pb-28 sm:pb-32' : 'pb-14'
      }`}
    >
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          if (!usesRealAudioRef.current) return;
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            durationRef.current = d;
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          if (!usesRealAudioRef.current) return;
          playbackTimeRef.current = e.currentTarget.currentTime;
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          if (!usesRealAudioRef.current) return;
          if (repeatOnRef.current && audioRef.current) {
            try {
              audioRef.current.currentTime = 0;
              audioRef.current.play().catch(() => setIsPlaying(false));
            } catch {
              setIsPlaying(false);
            }
          } else {
            handleNextTrack();
          }
        }}
        onError={() => {
          if (usesRealAudioRef.current) setIsPlaying(false);
        }}
      />
      <input
        ref={mp3InputRef}
        type="file"
        accept="audio/mpeg,.mp3,audio/*,.wav,.m4a,.ogg"
        multiple
        onChange={handleMp3Upload}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* Floating round vinyl disc object during drag */}
      {dragState && (
        <div
          ref={dragChipRef}
          className="fixed left-0 top-0 z-[70] pointer-events-none flex flex-col items-center gap-1.5 will-change-transform"
          style={{
            transform: `translate3d(${pointerPosRef.current.x}px, ${pointerPosRef.current.y}px, 0) translate(-50%, -50%)`,
          }}
        >
          <VinylDiscObject
            song={dragState.song}
            coverUrl={resolveCover(dragState.song)}
            sizeClass="w-[80px] h-[80px]"
            className="ring-2 ring-[#912822] scale-105"
          />
          <span className="max-w-[160px] truncate rounded-full bg-[#141413]/92 text-white px-2.5 py-0.5 text-[11px] font-semibold shadow-lg">
            {dragState.song.title}
          </span>
        </div>
      )}

      {/* Clean Top Bar: Back + Frame Name + Counter + Light Toggle */}
      <header className="w-full bg-[#EAEAE7]/95 backdrop-blur-sm border-b border-black/10 sticky top-0 z-30">
        <div className="max-w-[760px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/18 bg-white px-3.5 py-1.5 text-sm font-semibold text-[#141413] hover:border-[#912822] hover:text-[#912822] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Буцах</span>
          </button>

          <p className="text-sm sm:text-base font-bold text-[#141413] truncate">
            {selectedFrame.shortName}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <span className="tabular-nums text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-black/15 text-[#141413]">
              {assignedCount}/{selectedFrame.discCount}
            </span>
            <button
              type="button"
              onClick={() => setManualLightOn((v) => !v)}
              aria-label="Арын гэрэл солих"
              aria-pressed={isLightOn}
              className={`h-8.5 w-8.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isLightOn
                  ? 'bg-[#D99B3D] text-[#141413] shadow-sm'
                  : 'bg-white border border-black/15 text-[#454542] hover:text-[#141413]'
              }`}
            >
              <Lightbulb className={`h-4 w-4 ${isLightOn ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-[980px] mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* TOP VIEW: Frame Preview + Backing Switcher + Source Controls + Big Vinyl Player */}
        <div className="max-w-[740px] mx-auto space-y-5">
          {/* Large Frame Photo with warm backlight glow & disc spots */}
          <div ref={frameAnchorRef} className="relative w-full mx-auto scroll-mt-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-500 will-change-[opacity]"
              style={{
                opacity: isLightOn ? 1 : 0,
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,198,104,0.88) 0%, rgba(255,154,56,0.46) 48%, rgba(255,138,40,0.14) 68%, rgba(255,138,40,0) 84%)',
              }}
            />

            <div
              style={{ aspectRatio: selectedFrame.aspectRatioCss }}
              className={`relative z-10 w-full select-none transition-shadow duration-500 ${
                isLightOn
                  ? 'shadow-[0_0_28px_rgba(255,180,76,0.72),0_0_64px_rgba(255,148,52,0.42),0_18px_40px_rgba(0,0,0,0.22)]'
                  : 'shadow-[0_22px_48px_rgba(0,0,0,0.2)]'
              }`}
            >
              <img
                src={selectedFrame.imageUrl}
                alt={selectedFrame.name}
                draggable={false}
                className="w-full h-full object-cover block pointer-events-none"
              />

              {/* Custom inner backing behind all discs & clipped inside black border */}
              <FrameInnerBackgroundLayer frame={selectedFrame} background={frameBackground} />

              {/* BIG DISC OVERLAY — rotates while playing */}
              <button
                ref={bigDiscElRef}
                type="button"
                onClick={handleBigDiscClick}
                aria-label={isPlaying ? 'Зогсоох' : 'Тоглуулах'}
                style={{
                  left: `${selectedFrame.bigDisc.cx}%`,
                  top: `${selectedFrame.bigDisc.cy}%`,
                  width: `${selectedFrame.bigDisc.width}%`,
                }}
                className={`group absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden cursor-pointer transition-transform duration-150 ${
                  hoverTarget === 'big' ? 'ring-4 ring-[#912822] scale-[1.04]' : ''
                }`}
              >
                <img
                  src={BLUE_VINYL_DISC_URL}
                  alt="Цэнхэр шошготой гол винил диск"
                  draggable={false}
                  className="w-full h-full object-cover rounded-full scale-[1.06] animate-vinyl-play pointer-events-none will-change-transform"
                  style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
                />
              </button>

              {/* SMALL DISC SPOTS (6 / 9 / 12 / 16) */}
              {selectedFrame.smallDiscs.map((spot, idx) => {
                const assigned = assignments[idx];
                const isDropHover = hoverTarget === idx;
                const isSlotSelected = selectedDiscIndex === idx;
                const isSnapping = snappingSlot === idx;
                const isCompact = selectedFrame.discCount >= 12;

                return (
                  <div
                    key={`${selectedFrame.id}-slot-${idx}`}
                    ref={(el) => {
                      smallDiscElsRef.current[idx] = el;
                    }}
                    style={{
                      left: `${spot.cx}%`,
                      top: `${spot.cy}%`,
                      width: `${spot.width}%`,
                    }}
                    className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSmallDiscClick(idx)}
                      aria-label={
                        assigned
                          ? `${idx + 1}-р диск: ${assigned.title}`
                          : `${idx + 1}-р хоосон диск`
                      }
                      className={`group relative w-full h-full rounded-full overflow-hidden flex items-center justify-center cursor-pointer transition-all duration-200 ${
                        isSnapping
                          ? 'scale-110 ring-4 ring-[#D99B3D]'
                          : isDropHover
                            ? 'ring-4 ring-[#912822] scale-[1.08]'
                            : isSlotSelected
                              ? 'ring-3 ring-[#912822]'
                              : 'hover:ring-2 hover:ring-black/55'
                      }`}
                    >
                      {assigned ? (
                        <div className="absolute inset-0 rounded-full overflow-hidden">
                          <AssignedDiscArtwork
                            song={assigned}
                            uploadedCoverUrl={uploadedCoverUrl}
                          />
                        </div>
                      ) : (
                        <BlankVinylDisc
                          className={
                            isDropHover || isSlotSelected
                              ? 'ring-2 ring-[#912822]'
                              : ''
                          }
                        />
                      )}
                    </button>

                    {assigned && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSmallDisc(idx);
                        }}
                        aria-label={`${idx + 1}-р диск цэвэрлэх`}
                        className={`absolute -top-1 -right-1 z-20 rounded-full bg-[#141413] text-white hover:bg-[#912822] border border-white flex items-center justify-center shadow cursor-pointer ${
                          isCompact ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-5 w-5 sm:h-6 sm:w-6'
                        }`}
                      >
                        <X className={isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inner white backing background switcher */}
          <FrameBackgroundPicker
            value={frameBackground}
            onChange={onChangeFrameBackground}
          />

          {/* Primary Action Buttons: Spotify connect + Multi MP3 upload + Cover image */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSpotifySetup((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
                  spotifySession
                    ? 'bg-[#1DB954] text-[#141413]'
                    : 'bg-[#141413] text-white hover:bg-[#2B2D33]'
                }`}
              >
                <Disc3 className="h-3.5 w-3.5" />
                <span>{spotifySession ? 'Spotify холбогдсон' : 'Spotify account-аар холбох'}</span>
              </button>
              <button
                type="button"
                onClick={() => mp3InputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#912822] hover:bg-[#a83029] text-white px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploadedSongs.length > 0
                    ? `MP3 нэмэх (${uploadedSongs.length})`
                    : 'MP3 оруулах'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  uploadedCoverUrl
                    ? 'bg-[#141413] border-[#141413] text-white'
                    : 'border-black/20 bg-white text-[#141413] hover:border-[#912822]'
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{uploadedCoverUrl ? 'Зураг солих' : 'Зураг оруулах'}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('choose')}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white text-[#525250] hover:text-[#141413] px-3 py-2.5 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <span>Эх үүсвэр</span>
              </button>
              {assignedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateAssignments({});
                    showNotice(`Бүх ${selectedFrame.discCount} дискийг цэвэрлэлээ`);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white text-[#525250] hover:text-[#912822] px-3 py-2.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Цэвэрлэх</span>
                </button>
              )}
            </div>

            {spotifyReconnectMessage && (
              <div className="rounded-xl border border-[#912822]/30 bg-[#912822]/8 px-3.5 py-2.5 text-xs font-semibold text-[#912822]">
                {spotifyReconnectMessage}
              </div>
            )}

            <AnimatePresence>
              {showSpotifySetup && (
                <SpotifyConnectPanel
                  key={spotifyReconnectMessage || spotifyAuthError || 'spotify-panel'}
                  session={spotifySession}
                  onSessionUpdated={(nextSession) => {
                    onSpotifySessionUpdated(nextSession);
                    setSpotifyReconnectMessage(null);
                    setChosenSource('spotify');
                    setUseSpotifyMode(true);
                    setSpotifyTab('recent');
                    showNotice('Spotify амжилттай холбогдлоо');
                  }}
                  onSessionCleared={() => {
                    onSpotifySessionCleared();
                    setUseSpotifyMode(false);
                    setChosenSource('demo');
                  }}
                  onClose={() => setShowSpotifySetup(false)}
                  authError={spotifyReconnectMessage || spotifyAuthError}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Big Vinyl Player Card */}
          <div className="rounded-3xl border border-black/10 bg-white/95 p-4 sm:p-5 shadow-[0_12px_34px_rgba(0,0,0,0.08)] space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <button
                type="button"
                onClick={handleBigDiscClick}
                aria-label={isPlaying ? 'Зогсоох' : 'Тоглуулах'}
                className="shrink-0 cursor-pointer relative group"
              >
                <VinylDiscPreview
                  labelImageUrl={
                    currentSong?.source === 'mp3'
                      ? currentSong.customLabelUrl
                      : resolveCover(currentSong)
                  }
                  labelZoom={currentSong?.customLabelZoom}
                  labelOffsetX={currentSong?.customLabelOffsetX}
                  labelOffsetY={currentSong?.customLabelOffsetY}
                  isPlaying={isPlaying && Boolean(currentSong)}
                  sizeClass="w-[116px] h-[116px] sm:w-[132px] sm:h-[132px]"
                  className="shadow-[0_14px_30px_rgba(0,0,0,0.28)]"
                />
              </button>

              <div className="min-w-0 flex-1 w-full space-y-3 text-center sm:text-left">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    {currentSong && (
                      <span className="inline-flex items-center rounded-full bg-[#141413] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wide">
                        {currentSong.source === 'mp3'
                          ? 'MP3'
                          : currentSong.source === 'spotify'
                            ? 'Spotify'
                            : 'Демо'}
                      </span>
                    )}
                    {statusNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#912822]">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{statusNotice}</span>
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 text-lg sm:text-xl font-bold leading-snug text-[#141413] break-words">
                    {currentSong ? currentSong.title : 'Дуу сонгоно уу'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#525250] mt-0.5 break-words">
                    {currentSong ? currentSong.artist : 'MP3 оруулах эсвэл доорх картуудаас сонгоно уу'}
                  </p>
                </div>

                {/* Waveform seek bar */}
                <div className="flex items-center gap-2.5">
                  <span className="tabular-nums text-[11px] font-semibold text-[#141413] w-9 text-right shrink-0">
                    {formatDuration(currentTime)}
                  </span>
                  <div
                    role="slider"
                    aria-label="Дууны явц"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(currentTime)}
                    tabIndex={0}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      handleSeek((e.clientX - rect.left) / rect.width);
                    }}
                    className="flex-1 h-8 flex items-center justify-between gap-[2px] cursor-pointer min-w-0"
                  >
                    {waveBars.map((amp, idx) => {
                      const denom = Math.max(1, waveBars.length - 1);
                      const filled = idx / denom <= progressRatio;
                      return (
                        <span
                          key={idx}
                          className={`flex-1 rounded-full ${filled ? 'bg-[#141413]' : 'bg-black/18'}`}
                          style={{ height: `${Math.round(amp * 100)}%` }}
                        />
                      );
                    })}
                  </div>
                  <span className="tabular-nums text-[11px] font-semibold text-[#525250] w-9 shrink-0">
                    {formatDuration(duration)}
                  </span>
                </div>

                {/* Transport + Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2 mx-auto sm:mx-0">
                    <button
                      type="button"
                      onClick={() => setShuffleOn((s) => !s)}
                      aria-label="Санамсаргүй"
                      className={`h-8.5 w-8.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        shuffleOn ? 'text-[#912822] bg-[#912822]/10' : 'text-[#525250] hover:text-[#141413]'
                      }`}
                    >
                      <Shuffle className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handlePrevTrack}
                      aria-label="Өмнөх"
                      className="h-9 w-9 rounded-full flex items-center justify-center text-[#141413] hover:bg-black/8 cursor-pointer"
                    >
                      <SkipBack className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleBigDiscClick}
                      aria-label={isPlaying ? 'Зогсоох' : 'Тоглуулах'}
                      className="h-11 w-11 rounded-full bg-[#141413] hover:bg-[#912822] text-white flex items-center justify-center shadow-md transition-colors cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5 fill-current" />
                      ) : (
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleNextTrack}
                      aria-label="Дараах"
                      className="h-9 w-9 rounded-full flex items-center justify-center text-[#141413] hover:bg-black/8 cursor-pointer"
                    >
                      <SkipForward className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepeatOn((r) => !r)}
                      aria-label="Давтах"
                      className={`h-8.5 w-8.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        repeatOn ? 'text-[#912822] bg-[#912822]/10' : 'text-[#525250] hover:text-[#141413]'
                      }`}
                    >
                      <Repeat className="h-4 w-4" />
                    </button>
                  </div>

                  {currentSong && (
                    <div className="flex items-center gap-2 mx-auto sm:mx-0">
                      {currentSong.source === 'mp3' && (
                        <button
                          type="button"
                          onClick={() => setEditingVinylSong(currentSong)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white hover:border-[#141413] px-3.5 py-2 text-xs font-bold text-[#141413] cursor-pointer whitespace-nowrap"
                        >
                          <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Томруулах</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => assignSongToNextEmptySpot(currentSong)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#912822] hover:bg-[#aa322b] text-white px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shadow-sm"
                      >
                        {isCurrentAssigned ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Дахин оноох</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>Сонгох</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Spotify embed directly inside the vinyl player card when playing a Spotify track without preview_url */}
            {currentSong?.source === 'spotify' &&
              !currentSong.audioUrl &&
              currentSong.spotifyTrackId && (
                <div className="pt-1 border-t border-black/8">
                  <iframe
                    title={currentSong.title}
                    src={buildSpotifyEmbedUrl(currentSong.spotifyTrackId)}
                    width="100%"
                    height="152"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="rounded-2xl w-full border-0 bg-[#121316]"
                  />
                </div>
              )}
          </div>

          {/* Search bar */}
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#525250]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (useSpotifyMode && spotifySession && spotifyTab !== 'search') {
                  setSpotifyTab('search');
                }
              }}
              placeholder={
                useSpotifyMode && spotifySession
                  ? 'Spotify дуу хайх...'
                  : 'Дуу, хамтлаг хайх...'
              }
              className="w-full rounded-full border border-black/15 bg-white pl-10 pr-10 py-2.5 text-sm text-[#141413] placeholder:text-[#6B6B68] focus:outline-none focus:border-[#141413] shadow-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Хайлт цэвэрлэх"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#525250] hover:text-[#141413] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Helper card renderer for compact horizontal sideways-scrolling cards */}
        {(() => {
          const cardWidthClass =
            'snap-start flex-none basis-[160px] w-[160px] max-w-[44vw] sm:basis-[176px] sm:w-[176px] lg:basis-[186px] lg:w-[186px]';

          const renderSongCard = (song: Song, keyPrefix: string) => {
            const isCurrent = currentSong?.id === song.id;
            const isInFrame = Object.values(assignments).some((s) => s?.id === song.id);
            const cover = resolveCover(song);
            const isMp3 = song.source === 'mp3';
            const cardPlaying = isCurrent && isPlaying;

            return (
              <article
                key={`${keyPrefix}-${song.id}`}
                className={`${cardWidthClass} rounded-2xl border bg-white shadow-[0_4px_14px_rgba(0,0,0,0.06)] hover:shadow-[0_10px_22px_rgba(0,0,0,0.11)] transition-all duration-200 flex flex-col overflow-hidden ${
                  isCurrent ? 'border-[#912822] ring-2 ring-[#912822]/20' : 'border-black/10'
                }`}
              >
                {/* Cover / Vinyl Artwork */}
                <div className="relative aspect-square w-full overflow-hidden bg-[#141413] flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => handleSongTap(song)}
                    aria-label={cardPlaying ? `${song.title} зогсоох` : `${song.title} тоглуулах`}
                    className="w-full h-full flex items-center justify-center cursor-pointer group"
                  >
                    {isMp3 ? (
                      <div className="w-full h-full bg-[radial-gradient(circle_at_35%_28%,#2B2C31_0%,#141416_62%,#0E0E10_100%)] flex items-center justify-center p-3.5">
                        <VinylDiscPreview
                          labelImageUrl={song.customLabelUrl || uploadedCoverUrl || undefined}
                          labelZoom={song.customLabelZoom}
                          labelOffsetX={song.customLabelOffsetX}
                          labelOffsetY={song.customLabelOffsetY}
                          isPlaying={cardPlaying}
                          sizeClass="w-full h-full"
                          className="shadow-[0_8px_20px_rgba(0,0,0,0.45)] group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    ) : cover ? (
                      <img
                        src={cover}
                        alt={song.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <AlbumSleeve
                        song={song}
                        size="sm"
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                  </button>

                  {/* Drag-to-frame grip */}
                  <button
                    type="button"
                    onPointerDown={(e) => startDragSong(e, song)}
                    aria-label={`${song.title} чирж тавих`}
                    className="absolute top-1.5 left-1.5 h-6.5 w-6.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm text-white flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </button>

                  {/* Quiet source + duration chip */}
                  <span className="pointer-events-none absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/62 backdrop-blur-sm text-white px-1.5 py-0.5 text-[9px] font-semibold tabular-nums">
                    {isInFrame && (
                      <span
                        aria-label="Жаазанд орсон"
                        className="h-1.5 w-1.5 rounded-full bg-[#4BA3FF] shrink-0"
                      />
                    )}
                    <span>
                      {isMp3 ? 'MP3' : song.source === 'spotify' ? 'Spotify' : 'Демо'} ·{' '}
                      {formatDuration(song.durationSec)}
                    </span>
                  </span>

                  {isMp3 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingVinylSong(song);
                      }}
                      aria-label={`${song.title} зураг тохируулах`}
                      className="absolute bottom-1.5 left-1.5 h-7 w-7 rounded-full bg-white/92 hover:bg-white text-[#141413] shadow flex items-center justify-center cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    isInFrame && (
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#2467B5] text-white px-1.5 py-0.5 text-[9px] font-bold shadow">
                        <Check className="h-2.5 w-2.5" />
                        <span>Жаазанд</span>
                      </span>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => handleSongTap(song)}
                    aria-label={cardPlaying ? 'Зогсоох' : 'Тоглуулах'}
                    className={`absolute bottom-1.5 right-1.5 h-8 w-8 rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-105 cursor-pointer ${
                      cardPlaying ? 'bg-[#912822] text-white' : 'bg-white text-[#141413]'
                    }`}
                  >
                    {cardPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </div>

                {/* Compact Text & Actions */}
                <div className="p-2.5 flex flex-col flex-1 min-w-0 gap-2">
                  <div className="min-w-0">
                    <h4 className="text-[13px] font-bold text-[#141413] leading-tight line-clamp-2 break-words">
                      {song.title}
                    </h4>
                    <p className="text-[11px] text-[#525250] leading-tight line-clamp-1 break-words mt-0.5">
                      {song.artist}
                    </p>
                  </div>

                  <div className="mt-auto flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleSongTap(song)}
                      aria-label={cardPlaying ? 'Зогсоох' : 'Тоглуулах'}
                      className="h-8 w-8 rounded-full border border-black/18 bg-white hover:border-[#141413] text-[#141413] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {cardPlaying ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => assignSongToNextEmptySpot(song)}
                      className="h-8 flex-1 min-w-0 inline-flex items-center justify-center gap-1 rounded-full bg-[#912822] hover:bg-[#a83029] text-white px-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {isInFrame ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>Оноосон</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 shrink-0" />
                          <span>Сонгох</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          };

          const renderPlaylistCard = (pl: Playlist, keyPrefix: string) => {
            const active = selectedPlaylistId === pl.id;
            return (
              <button
                key={`${keyPrefix}-${pl.id}`}
                type="button"
                onClick={() => handlePlayPlaylist(pl)}
                className={`${cardWidthClass} rounded-2xl border bg-white text-left overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.06)] hover:shadow-[0_10px_22px_rgba(0,0,0,0.11)] transition-all duration-200 flex flex-col cursor-pointer ${
                  active ? 'border-[#141413] ring-2 ring-[#141413]/15' : 'border-black/10'
                }`}
              >
                <div
                  className="relative aspect-square w-full overflow-hidden flex items-center justify-center"
                  style={{ backgroundColor: pl.accentBg, color: pl.accentText }}
                >
                  {uploadedCoverUrl && !pl.isSpotify ? (
                    <img
                      src={uploadedCoverUrl}
                      alt={pl.title}
                      className="w-full h-full object-cover"
                    />
                  ) : pl.artworkUrl ? (
                    <img
                      src={pl.artworkUrl}
                      alt={pl.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Music className="h-10 w-10 opacity-85" />
                  )}
                  <span className="absolute bottom-1.5 right-1.5 h-8 w-8 rounded-full bg-white text-[#141413] shadow-md flex items-center justify-center">
                    <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                  </span>
                </div>
                <div className="p-2.5 min-w-0">
                  <p className="text-[13px] font-bold text-[#141413] leading-tight line-clamp-2 break-words">
                    {pl.title}
                  </p>
                  <p className="text-[11px] text-[#525250] leading-tight line-clamp-1 break-words mt-0.5">
                    {pl.isSpotify ? pl.description : `${pl.songIds.length} дуу`}
                  </p>
                </div>
              </button>
            );
          };

          const rowClass =
            'flex gap-2.5 sm:gap-3 overflow-x-auto pb-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x snap-mandatory scroll-smooth';

          return (
            <div className="space-y-6 pt-1">
              {/* 1. My MP3 Horizontal Row */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                    Миний MP3 ({uploadedSongs.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => mp3InputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#141413] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>MP3 нэмэх</span>
                  </button>
                </div>

                <div className={rowClass}>
                  {uploadedSongs.map((song) => renderSongCard(song, 'mp3-row'))}

                  {/* Always-available multi-MP3 append card */}
                  <button
                    type="button"
                    onClick={() => mp3InputRef.current?.click()}
                    className={`${cardWidthClass} min-h-[210px] rounded-2xl border-2 border-dashed border-black/18 bg-white/75 hover:bg-white hover:border-[#912822] transition-colors flex flex-col items-center justify-center gap-2.5 p-3.5 text-center cursor-pointer`}
                  >
                    <span className="h-11 w-11 rounded-xl bg-[#912822]/10 text-[#912822] flex items-center justify-center">
                      <Upload className="h-5 w-5" />
                    </span>
                    <div className="space-y-1 min-w-0">
                      <p className="text-[13px] font-bold text-[#141413] leading-tight break-words">
                        {uploadedSongs.length > 0 ? 'Өөр MP3 нэмэх' : 'MP3 оруулах'}
                      </p>
                      <p className="text-[11px] text-[#525250] leading-tight break-words">
                        Олон дуу зэрэг сонгож болно
                      </p>
                    </div>
                  </button>
                </div>
              </section>

              {/* 2. Connected Spotify Horizontal Sections */}
              {spotifySession && (
                <section className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                      Spotify · {spotifySession.displayName || 'Холбогдсон'}
                    </h3>
                    <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-0.5">
                      {[
                        { id: 'recent' as const, label: 'Сүүлд сонссон' },
                        { id: 'playlists' as const, label: 'Плейлистүүд' },
                        { id: 'saved' as const, label: 'Хадгалсан' },
                        { id: 'search' as const, label: 'Хайх' },
                      ].map((tab) => {
                        const active = useSpotifyMode && spotifyTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setChosenSource('spotify');
                              setUseSpotifyMode(true);
                              setSpotifyTab(tab.id);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#1DB954] text-[#111214]'
                                : 'bg-white border border-black/15 text-[#454542] hover:border-[#141413]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {spotifyLoading && (
                    <p className="text-xs font-medium text-[#525250]">
                      Spotify-оос ачаалж байна...
                    </p>
                  )}
                  {spotifyError && (
                    <p className="text-xs font-semibold text-[#912822]">{spotifyError}</p>
                  )}

                  {spotifyRecent.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#141413]">Сүүлд сонссон</h4>
                      <div className={rowClass}>
                        {spotifyRecent.map((song) => renderSongCard(song, 'sp-recent'))}
                      </div>
                    </div>
                  )}

                  {spotifyPlaylists.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#141413]">Spotify плейлистүүд</h4>
                      <div className={rowClass}>
                        {spotifyPlaylists.map((pl) => renderPlaylistCard(pl, 'sp-pl'))}
                      </div>
                    </div>
                  )}

                  {spotifyPlaylistTracks.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#141413]">Плейлистийн дуунууд</h4>
                      <div className={rowClass}>
                        {spotifyPlaylistTracks.map((song) => renderSongCard(song, 'sp-pl-track'))}
                      </div>
                    </div>
                  )}

                  {spotifySaved.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#141413]">Хадгалсан дуунууд</h4>
                      <div className={rowClass}>
                        {spotifySaved.map((song) => renderSongCard(song, 'sp-saved'))}
                      </div>
                    </div>
                  )}

                  {useSpotifyMode && spotifyTab === 'search' && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-[#141413]">Spotify хайлтын үр дүн</h4>
                      {spotifyResults.length > 0 ? (
                        <div className={rowClass}>
                          {spotifyResults.map((song) => renderSongCard(song, 'sp-search'))}
                        </div>
                      ) : (
                        !spotifyLoading && (
                          <p className="text-xs text-[#525250] rounded-2xl bg-white/80 border border-black/8 px-4 py-4">
                            {searchQuery.trim()
                              ? 'Тохирох Spotify дуу олдсонгүй.'
                              : 'Дээрх хайлтын мөрөнд дуу эсвэл уран бүтээлчийн нэр бичнэ үү.'}
                          </p>
                        )
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* 3. Category Chips (single horizontal scroll row) */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                    Хөгжмийн ангилал
                  </h3>
                  {selectedPlaylistId && (
                    <button
                      type="button"
                      onClick={() => setSelectedPlaylistId(null)}
                      className="text-xs font-semibold text-[#912822] cursor-pointer whitespace-nowrap"
                    >
                      Шүүлт цэвэрлэх
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                  {CATEGORIES.map((cat) => {
                    const active = !useSpotifyMode && activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setChosenSource(cat.id === 'mp3' ? 'mp3' : 'demo');
                          setUseSpotifyMode(false);
                          setSelectedPlaylistId(null);
                          setActiveCategory(cat.id);
                        }}
                        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-black/15 hover:border-[#141413]'
                        }`}
                      >
                        {cat.label}
                        {cat.id === 'mp3' ? ` (${uploadedSongs.length})` : ''}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Filtered Songs / Category Row (horizontal BIG cards — NO vertical list, skip duplicates of MP3/Spotify rows) */}
              {!(useSpotifyMode && spotifySession) && activeCategory !== 'mp3' && (
                <section className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                      {activeCategory === 'all'
                        ? 'Бүх дуу'
                        : CATEGORIES.find((c) => c.id === activeCategory)?.label || 'Бүх дуу'}
                    </h3>
                    <span className="text-xs font-medium text-[#525250] tabular-nums">
                      {filteredSongs.length} дуу
                    </span>
                  </div>

                  {filteredSongs.length > 0 ? (
                    <div className={rowClass}>
                      {filteredSongs.map((song) => renderSongCard(song, 'all-row'))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-black/10 bg-white px-5 py-6 text-center text-sm text-[#525250]">
                      Тохирох дуу олдсонгүй.
                    </div>
                  )}
                </section>
              )}

              {/* 5. Featured Collection Horizontal Row */}
              <section className="space-y-2.5">
                <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                  Шилмэл цуглуулга
                </h3>
                <div className={rowClass}>
                  {collectionCards.map((song) => renderSongCard(song, 'col-row'))}
                </div>
              </section>

              {/* 6. Playlists Horizontal Row */}
              <section className="space-y-2.5">
                <h3 className="text-base sm:text-lg font-bold text-[#141413]">
                  Дуртай плейлистүүд
                </h3>
                <div className={rowClass}>
                  {(spotifySession && spotifyPlaylists.length > 0
                    ? MONGOLIAN_PLAYLISTS
                    : visiblePlaylists
                  ).map((pl) => renderPlaylistCard(pl, 'pl-row'))}
                </div>
              </section>
            </div>
          );
        })()}
      </main>

      {/* Sticky Bottom Now-Playing Bar with Title + "Сонгох" Button */}
      <AnimatePresence>
        {currentSong && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pt-1 pointer-events-none"
          >
            <div className="pointer-events-auto max-w-[740px] mx-auto rounded-2xl bg-[#141413]/96 backdrop-blur-md text-white border border-white/12 shadow-[0_14px_40px_rgba(0,0,0,0.42)] px-3 py-2.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Зогсоох' : 'Тоглуулах'}
                className="h-10 w-10 rounded-full bg-white text-[#141413] hover:bg-[#D99B3D] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-4.5 w-4.5 fill-current" />
                ) : (
                  <Play className="h-4.5 w-4.5 fill-current ml-0.5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-tight truncate">{currentSong.title}</p>
                <p className="text-[11px] text-white/72 truncate">
                  {currentSong.artist} · {assignedCount}/{selectedFrame.discCount}
                </p>
              </div>

              <button
                type="button"
                onClick={() => assignSongToNextEmptySpot(currentSong)}
                className="inline-flex items-center gap-1 rounded-full bg-[#912822] hover:bg-[#aa322b] text-white px-4 py-2 text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap shadow"
              >
                {isCurrentAssigned ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Дахин оноох</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Сонгох</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Enlarged MP3 Vinyl Disc Label Editor Modal */}
      {editingVinylSong && (
        <VinylLabelEditorModal
          song={editingVinylSong}
          isPlaying={currentSong?.id === editingVinylSong.id && isPlaying}
          onTogglePlay={() => {
            if (currentSong?.id === editingVinylSong.id) {
              setIsPlaying((p) => !p);
            } else {
              playSongOnBigDisc(editingVinylSong);
            }
          }}
          onClose={() => setEditingVinylSong(null)}
          onAddToFrame={(song: Song, label: CustomLabelData) => {
            const updatedSong: Song = {
              ...song,
              customLabelUrl: label.customLabelUrl,
              customLabelZoom: label.customLabelZoom,
              customLabelOffsetX: label.customLabelOffsetX,
              customLabelOffsetY: label.customLabelOffsetY,
            };
            setUploadedSongs((prev) =>
              prev.map((s) => (s.id === updatedSong.id ? updatedSong : s))
            );
            if (currentSong?.id === updatedSong.id) {
              setCurrentSong(updatedSong);
            }
            setEditingVinylSong(null);
            assignSongToNextEmptySpot(updatedSong);
            window.setTimeout(() => {
              frameAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 80);
          }}
        />
      )}
    </div>
  );
}
