import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, ImagePlus, Play, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useGlobalPlayer } from '../context/GlobalPlayerContext';
import { useIsInViewport } from '../hooks/useIsInViewport';
import { buildWaveform, FRAME_PRODUCTS, UNIFIED_FRAME_OUTER_CLASS } from '../data/catalog';
import {
  CATALOG_TOTAL_COUNT,
  GENRE_ORDER,
  matchesSongQuery,
  MONGOLIAN_TRACKS,
  normalizeSearchText,
} from '../data/mongolianTracks';
import type { DiscAssignments, FrameBackgroundState, FrameProduct, Song } from '../types';
import { FrameBackgroundPicker } from './FrameBackgroundPicker';
import { FramePhotoStage } from './FramePhotoStage';
import { AssignedDiscArtwork, BlankVinylDisc, VinylDiscPreview } from './VinylDiscPreview';
import { CustomLabelData, VinylLabelEditorModal } from './VinylLabelEditorModal';

const MP3_STORAGE_KEY = 'vinyl_frame_uploaded_mp3_meta_v1';
const DRAG_THRESHOLD_PX = 6;
const TOUCH_LONG_PRESS_MS = 220;
const INITIAL_ROW_BATCH = 12;
const SINGLE_GENRE_INITIAL_BATCH = 24;
const ROW_LOAD_STEP = 20;

type DropTarget = 'big' | number | null;

interface SongPickerWindowProps {
  selectedFrame: FrameProduct;
  onSelectFrame: (frameId: string) => void;
  assignments: DiscAssignments;
  onUpdateAssignments: (next: DiscAssignments) => void;
  uploadedCoverUrl: string | null;
  onUploadCoverUrl: (url: string | null) => void;
  frameBackground: FrameBackgroundState;
  onChangeFrameBackground: (next: FrameBackgroundState) => void;
  cleanView: boolean;
  onToggleCleanView: () => void;
  onSetCleanView: (next: boolean) => void;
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

interface GenreGroup {
  genre: string;
  songs: Song[];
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

const RoundSongDisc = React.memo(function RoundSongDisc({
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
      className={`relative rounded-full aspect-square shrink-0 overflow-hidden flex items-center justify-center transition-shadow duration-200 select-none ${sizeClass} ${
        selected
          ? 'ring-3 ring-[#912822] shadow-[0_0_0_3px_rgba(145,40,34,0.18)]'
          : active
            ? 'ring-2 ring-[#D99B3D] shadow-[0_0_0_3px_rgba(217,155,61,0.22)]'
            : 'ring-1 ring-black/15'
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
              width={160}
              height={160}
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

      {/* Selected indicator badge directly on the disc */}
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
});

export function SongPickerWindow({
  selectedFrame,
  onSelectFrame,
  assignments,
  onUpdateAssignments,
  uploadedCoverUrl,
  frameBackground,
  onChangeFrameBackground,
  cleanView,
  onToggleCleanView,
  onSetCleanView,
  onBack,
}: SongPickerWindowProps) {
  const {
    currentSong: playingSong,
    isPlaying: isPlayingNow,
    playSong,
    resolveArtwork: resolveSharedArtwork,
  } = useGlobalPlayer();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeGenre, setActiveGenre] = useState<string>('Бүгд');
  const [visibleByGenre, setVisibleByGenre] = useState<Record<string, number>>({});
  const [uploadedSongs, setUploadedSongs] = useState<Song[]>(() => loadSavedMp3s());
  const [placingSong, setPlacingSong] = useState<Song | null>(null);
  const [pendingRemoveSlot, setPendingRemoveSlot] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingVinylSong, setEditingVinylSong] = useState<Song | null>(null);

  // Pointer drag-and-drop onto the real frame photo
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [hoverTarget, setHoverTarget] = useState<DropTarget>(null);
  const [snappingSlot, setSnappingSlot] = useState<number | null>(null);

  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const frameSectionRef = useRef<HTMLElement | null>(null);
  const isFrameVisible = useIsInViewport(frameSectionRef);
  const animateFrameVisuals = isPlayingNow && isFrameVisible;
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

  const resolveArtwork = (song: Song): string | undefined => {
    if (song.customLabelUrl) return song.customLabelUrl;
    if (song.source === 'mp3') return song.artworkUrl || uploadedCoverUrl || undefined;
    return resolveSharedArtwork(song, 'small');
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

  const startSongPlayback = (song: Song) => {
    if (song.source === 'mp3' && !song.audioUrl) {
      showNotice('Энэ MP3 файлыг дахин оруулан тоглуулна уу');
      return;
    }
    playSong(song);
  };
  startPlaybackRef.current = startSongPlayback;

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    };
  }, []);

  // Clear pending remove confirmation when frame disc count changes
  useEffect(() => {
    setPendingRemoveSlot(null);
    setPlacingSong(null);
  }, [selectedFrame.id]);

  // Cancel placement or remove confirmation on Escape key
  useEffect(() => {
    if (!placingSong && pendingRemoveSlot === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlacingSong(null);
        setPendingRemoveSlot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [placingSong, pendingRemoveSlot]);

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
      setPlacingSong(null);
      triggerSnap(target);
      showNoticeRef.current(
        occupant
          ? `#${target + 1} дискэнд "${enriched.title}" солилоо`
          : `#${target + 1} дискэнд "${enriched.title}" орлоо`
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

        if (pending.fromSlot || pending.pointerType === 'mouse') {
          if (dist < DRAG_THRESHOLD_PX) return;
          promoteDrag(pending, e.clientX, e.clientY);
          if (e.cancelable) e.preventDefault();
          return;
        }

        // Touch inside sideways-scrolling row: upward vertical drag promotes immediately;
        // horizontal swipe cancels pending drag so native sideways scrolling stays smooth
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

  // Start tap-to-place mode from a song card's 'Сонгох' button
  const beginTapToPlace = (song: Song) => {
    const count = selectedFrame.discCount;
    let hasEmptySlot = false;
    for (let i = 0; i < count; i++) {
      if (!assignments[i]) {
        hasEmptySlot = true;
        break;
      }
    }

    if (!hasEmptySlot) {
      setPlacingSong(null);
      showNotice(`Бүх ${count} диск дүүрсэн байна — диск дээр дарж устгана уу`);
      return;
    }

    if (isSongAssigned(song)) {
      setPlacingSong(null);
      showNotice(`"${song.title}" аль хэдийн жаазанд сонгогдсон байна`);
      return;
    }

    setPendingRemoveSlot(null);
    if (cleanView) onSetCleanView(false);
    setPlacingSong(song);
    window.requestAnimationFrame(() => {
      frameSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const placeSongIntoSlot = (slotIdx: number, song: Song, labelOverride?: CustomLabelData) => {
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
      [slotIdx]: enriched,
    });
    setPlacingSong(null);
    setPendingRemoveSlot(null);
    triggerSnap(slotIdx);

    if (labelOverride) {
      setUploadedSongs((prev) => prev.map((s) => (s.id === song.id ? enriched : s)));
    }
    showNotice(`#${slotIdx + 1} дискэнд "${song.title}" орлоо`);
  };

  const insertSongWithLabel = (song: Song, labelOverride: CustomLabelData) => {
    const count = selectedFrame.discCount;
    for (let i = 0; i < count; i++) {
      if (assignments[i]?.id === song.id) {
        placeSongIntoSlot(i, song, labelOverride);
        return;
      }
    }
    for (let i = 0; i < count; i++) {
      if (!assignments[i]) {
        placeSongIntoSlot(i, song, labelOverride);
        return;
      }
    }
    showNotice(`Бүх ${count} диск дүүрсэн байна — диск дээр дарж устгана уу`);
  };

  const confirmRemoveSlot = (slotIdx: number) => {
    const removedTitle = assignments[slotIdx]?.title;
    const next: DiscAssignments = { ...assignments };
    delete next[slotIdx];
    onUpdateAssignments(next);
    setPendingRemoveSlot(null);
    if (removedTitle) {
      showNotice(`"${removedTitle}" жаазнаас хасагдлаа`);
    }
  };

  const handleSlotClick = (slotIdx: number) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    const existing = assignments[slotIdx];

    if (placingSong) {
      if (existing) {
        // Clicking a filled slot cancels placement mode cleanly
        setPlacingSong(null);
        return;
      }
      placeSongIntoSlot(slotIdx, placingSong);
      return;
    }

    if (existing) {
      // Tap-to-remove with lightweight confirmation (no visible × badge on discs)
      setPendingRemoveSlot((prev) => (prev === slotIdx ? null : slotIdx));
    }
  };

  // Tapping anywhere outside highlighted empty slots or 'Сонгох' buttons cancels placement mode
  const handleWindowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placingSong) return;
    const target = e.target as Element | null;
    if (target?.closest('[data-empty-slot="true"], [data-select-song="true"]')) return;
    setPlacingSong(null);
  };

  // Debounce heavy catalog filtering while keeping input typing instantaneous
  useEffect(() => {
    const trimmed = normalizeSearchText(searchQuery);
    if (!trimmed) {
      setDebouncedQuery('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedQuery(trimmed), 130);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Reset incremental row counts whenever filter or search changes
  useEffect(() => {
    setVisibleByGenre({});
  }, [debouncedQuery, activeGenre]);

  const normalizedQuery = debouncedQuery;

  const filteredMp3s = useMemo(
    () => uploadedSongs.filter((song) => matchesSongQuery(song, normalizedQuery)),
    [uploadedSongs, normalizedQuery]
  );

  // Full per-genre counts for the current search query (so chips show exact live totals)
  const genreGroups = useMemo<GenreGroup[]>(() => {
    const map = new Map<string, Song[]>();
    GENRE_ORDER.forEach((g) => map.set(g, []));
    MONGOLIAN_TRACKS.forEach((song) => {
      if (!matchesSongQuery(song, normalizedQuery)) return;
      const genreKey = song.genre.trim() || 'Бусад';
      const list = map.get(genreKey);
      if (list) list.push(song);
      else map.set(genreKey, [song]);
    });
    return Array.from(map.entries())
      .filter(([, songs]) => songs.length > 0)
      .map(([genre, songs]) => ({ genre, songs }));
  }, [normalizedQuery]);

  // Chip labels include all configured genres with live counts matching the active search
  const genreChips = useMemo(() => {
    const counts = new Map<string, number>();
    genreGroups.forEach((g) => counts.set(g.genre, g.songs.length));
    const total = genreGroups.reduce((sum, g) => sum + g.songs.length, 0);
    return [
      { label: 'Бүгд', count: total },
      ...GENRE_ORDER.map((g) => ({ label: g, count: counts.get(g) ?? 0 })),
    ];
  }, [genreGroups]);

  const visibleGenreGroups = useMemo<GenreGroup[]>(() => {
    if (activeGenre === 'Бүгд') return genreGroups;
    return genreGroups.filter((g) => g.genre === activeGenre);
  }, [genreGroups, activeGenre]);

  const totalAllMatchedCount =
    filteredMp3s.length + genreGroups.reduce((sum, g) => sum + g.songs.length, 0);
  const totalVisibleMatchedCount =
    (activeGenre === 'Бүгд' ? filteredMp3s.length : 0) +
    visibleGenreGroups.reduce((sum, g) => sum + g.songs.length, 0);

  const getRowLimit = (genre: string) =>
    visibleByGenre[genre] ??
    (activeGenre === 'Бүгд' ? INITIAL_ROW_BATCH : SINGLE_GENRE_INITIAL_BATCH);

  const loadMoreInGenre = (genre: string, totalLen: number) => {
    setVisibleByGenre((prev) => {
      const current =
        prev[genre] ?? (activeGenre === 'Бүгд' ? INITIAL_ROW_BATCH : SINGLE_GENRE_INITIAL_BATCH);
      return { ...prev, [genre]: Math.min(totalLen, current + ROW_LOAD_STEP) };
    });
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
          fileType: file.type || 'audio/mpeg',
          fileSize: file.size,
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
    if (placingSong?.id === songId) {
      setPlacingSong(null);
    }
  };

  const bigDiscArt = playingSong ? resolveArtwork(playingSong) : undefined;
  const bigDiscLargeArt = playingSong
    ? playingSong.customLabelUrl ||
      (playingSong.source === 'mp3'
        ? playingSong.artworkUrl || uploadedCoverUrl || undefined
        : resolveSharedArtwork(playingSong, 'large'))
    : undefined;

  return (
    <div
      onClick={handleWindowClick}
      className="min-h-[100svh] w-full bg-transparent text-[var(--ink)] font-sans overflow-x-clip flex flex-col pb-32 transition-colors duration-700"
    >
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

      {/* Glass Top Bar seamlessly over the same continuous artwork backdrop */}
      <header
        style={{ backgroundColor: 'var(--glass-strong)' }}
        className="sticky top-0 z-30 w-full sm:backdrop-blur-sm border-b border-[var(--divider)] transition-colors duration-700"
      >
        <div className="max-w-[780px] mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Буцах"
            style={{
              backgroundColor: 'var(--glass-strong)',
              borderColor: 'var(--glass-border)',
            }}
            className="h-9 w-9 rounded-full border text-[var(--ink)] hover:opacity-85 flex items-center justify-center transition-opacity cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 text-center">
            <p className="text-sm sm:text-base font-bold text-[var(--ink)] truncate leading-tight transition-colors duration-700">
              {selectedFrame.shortName}
            </p>
            <p className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums leading-tight transition-colors duration-700">
              Нийт {CATALOG_TOTAL_COUNT} дуу
            </p>
          </div>

          <span
            style={{
              backgroundColor: 'var(--glass-strong)',
              borderColor: 'var(--glass-border)',
            }}
            className="tabular-nums text-xs font-bold px-2.5 py-1 rounded-full border text-[var(--ink)] shrink-0 transition-colors duration-700"
          >
            {assignedCount}/{selectedFrame.discCount}
          </span>
        </div>
      </header>

      <main className="w-full max-w-[780px] mx-auto px-4 sm:px-6 pt-4 space-y-5">
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[95] w-[min(92vw,360px)] rounded-2xl bg-[#141413]/95 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-center shadow-xl"
          >
            {notice}
          </div>
        )}

        {/* 1) LARGE REAL FRAME PHOTO WITH BACKLIGHT GLOW, CLEAN VIEW, & TAP-TO-REMOVE DISCS (NO × BADGES) */}
        <section ref={frameSectionRef} className="space-y-2.5 scroll-mt-16">
          <div className="relative w-full mx-auto">
            {/* Warm backlight glow while playing (pauses visually when offscreen) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-500 ${
                isPlayingNow ? 'opacity-100 animate-backlight-pulse' : 'opacity-0'
              }`}
              style={{
                animationPlayState: animateFrameVisuals ? 'running' : 'paused',
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255,198,104,0.92) 0%, rgba(255,154,56,0.52) 48%, rgba(255,138,40,0.16) 70%, rgba(255,138,40,0) 86%)',
              }}
            />

            <FramePhotoStage
              outerRef={frameBoxRef}
              frame={selectedFrame}
              frameBackground={frameBackground}
              cleanView={cleanView}
              className={`z-10 ${UNIFIED_FRAME_OUTER_CLASS} select-none transition-shadow duration-500 ${
                isPlayingNow
                  ? 'shadow-[0_0_20px_rgba(255,180,76,0.58),0_12px_28px_rgba(0,0,0,0.26)] sm:shadow-[0_0_28px_rgba(255,180,76,0.72),0_18px_46px_rgba(0,0,0,0.28)]'
                  : 'shadow-[0_10px_24px_rgba(0,0,0,0.18)] sm:shadow-[0_18px_42px_rgba(0,0,0,0.2)]'
              } ${activeDrag || placingSong ? 'ring-2 ring-[#912822]/55' : ''}`}
            >
              {/* Big spinning vinyl disc (always visible; visual spin pauses when offscreen) */}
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
                  labelImageUrl={bigDiscLargeArt || bigDiscArt}
                  isPlaying={animateFrameVisuals}
                  sizeClass="w-full h-full"
                />
              </div>

              {/* Small discs overlaid on frame photo (hidden when cleanView is ON; ZERO × badges) */}
              {!cleanView &&
                selectedFrame.smallDiscs.map((spot, idx) => {
                  const assigned = assignments[idx];
                  const isHover = hoverTarget === idx;
                  const isPlacementTarget = Boolean(placingSong && !assigned);
                  const isSnapping = snappingSlot === idx;
                  const isPendingRemove = pendingRemoveSlot === idx;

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
                          : isPendingRemove
                            ? 'scale-108 z-20 ring-3 ring-[#912822] shadow-[0_0_0_4px_rgba(145,40,34,0.28)]'
                            : isPlacementTarget
                              ? 'scale-108 z-20 ring-3 ring-[#912822] shadow-[0_0_0_4px_rgba(255,196,102,0.75)] animate-pulse'
                              : activeDrag && !assigned
                                ? 'ring-2 ring-[#D99B3D]'
                                : ''
                      } ${isSnapping ? 'scale-110' : ''}`}
                    >
                      {assigned ? (
                        <button
                          type="button"
                          onPointerDown={(e) => beginDiscDrag(e, assigned, idx, true)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSlotClick(idx);
                          }}
                          aria-label={`${assigned.title} — дарж устгана`}
                          className="touch-none w-full h-full rounded-full overflow-hidden cursor-pointer active:cursor-grabbing focus:outline-none focus-visible:ring-3 focus-visible:ring-[#912822]"
                        >
                          <AssignedDiscArtwork
                            song={assigned}
                            uploadedCoverUrl={uploadedCoverUrl}
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-empty-slot="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSlotClick(idx);
                          }}
                          aria-label={
                            placingSong
                              ? `Энд тавих — диск ${idx + 1}`
                              : `Хоосон диск ${idx + 1}`
                          }
                          className="relative w-full h-full rounded-full overflow-hidden cursor-pointer focus:outline-none flex items-center justify-center"
                        >
                          <BlankVinylDisc />
                          {isPlacementTarget && (
                            <span className="pointer-events-none absolute inset-0 rounded-full bg-[#912822]/78 flex flex-col items-center justify-center text-white leading-none px-0.5">
                              <Plus className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.8]" />
                              <span className="hidden sm:block text-[8px] font-bold mt-0.5">
                                Энд тавих
                              </span>
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
            </FramePhotoStage>
          </div>

          {/* Inline lightweight confirmation bar when tapping an assigned disc to remove */}
          {pendingRemoveSlot !== null && assignments[pendingRemoveSlot] ? (
            <div
              role="alertdialog"
              aria-label="Дуу устгах баталгаажуулалт"
              style={{
                backgroundColor: 'var(--glass-strong)',
                borderColor: 'var(--glass-border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
              className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
            >
              <p className="text-xs sm:text-sm font-semibold text-[var(--ink)] min-w-0 flex-1">
                “{assignments[pendingRemoveSlot]!.title}” дууг жаазнаас устгах уу?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingRemoveSlot(null)}
                  style={{
                    backgroundColor: 'var(--glass)',
                    borderColor: 'var(--glass-border)',
                  }}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-bold text-[var(--ink)] hover:opacity-85 cursor-pointer"
                >
                  Болих
                </button>
                <button
                  type="button"
                  onClick={() => confirmRemoveSlot(pendingRemoveSlot)}
                  className="rounded-full bg-[#912822] hover:bg-[#761E19] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Устгах
                </button>
              </div>
            </div>
          ) : placingSong ? (
            <div
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                borderColor: 'var(--glass-border)',
                color: 'var(--accent-soft-text)',
              }}
              className="rounded-2xl border px-3.5 py-2 text-center text-xs sm:text-sm font-bold"
            >
              “{placingSong.title}” — гэрэлтсэн хоосон диск дээр дарж байрлуулна уу
            </div>
          ) : (
            <p className="text-center text-xs text-[var(--ink-soft)] transition-colors duration-700">
              {cleanView
                ? 'Цэвэр харах горим асаалттай — жижиг дискнүүд нуугдсан'
                : 'Дискээ чирж оруулна · Диск дээр дарж устгана'}
            </p>
          )}

          {/* Clean View toggle + Synced 6 / 9 / 12 / 16 Disc Count Selector */}
          <div
            style={{
              backgroundColor: 'var(--glass)',
              borderColor: 'var(--glass-border)',
              boxShadow: 'var(--card-shadow)',
            }}
            className="rounded-2xl border p-3 sm:p-3.5 flex flex-col gap-3 transition-colors duration-700"
          >
            <div className="flex items-center justify-between gap-2.5 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--ink-soft)]">Дискний тоо</span>
                <span
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-soft-text)',
                  }}
                  className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full"
                >
                  Сонгосон: {assignedCount}/{selectedFrame.discCount}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPendingRemoveSlot(null);
                  setPlacingSong(null);
                  onToggleCleanView();
                }}
                aria-pressed={cleanView}
                style={
                  cleanView
                    ? {
                        backgroundColor: 'var(--btn-active-bg)',
                        borderColor: 'var(--btn-active-bg)',
                        color: 'var(--btn-active-text)',
                      }
                    : {
                        backgroundColor: 'var(--glass-strong)',
                        borderColor: 'var(--glass-border)',
                        color: 'var(--ink)',
                      }
                }
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap hover:opacity-90"
              >
                {cleanView ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>Цэвэр харах</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Дискний тоо сонгох">
              {FRAME_PRODUCTS.map((frame) => {
                const active = frame.id === selectedFrame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => onSelectFrame(frame.id)}
                    aria-pressed={active}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--btn-active-bg)',
                            borderColor: 'var(--btn-active-bg)',
                            color: 'var(--btn-active-text)',
                          }
                        : {
                            backgroundColor: 'var(--glass-strong)',
                            borderColor: 'var(--glass-border)',
                            color: 'var(--ink)',
                          }
                    }
                    className="h-10 rounded-full text-sm font-bold border transition-all cursor-pointer tabular-nums hover:opacity-92"
                  >
                    {frame.discCount}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2) BACKING PICTURE EDITOR ('Арын зураг солих' with drag/pinch/slider/+/-) */}
        <FrameBackgroundPicker
          value={frameBackground}
          onChange={onChangeFrameBackground}
          frame={selectedFrame}
        />

        {/* 3) SEARCH + MULTI-MP3 UPLOAD + GENRE CHIPS */}
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            <div
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
              }}
              className="flex-1 min-w-0 h-11 rounded-full border px-3.5 flex items-center gap-2 focus-within:border-[var(--glass-border-strong)] transition-colors"
            >
              <Search className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Дуу, уран бүтээлч хайх (${CATALOG_TOTAL_COUNT})…`}
                aria-label="Дуу хайх"
                className="w-full min-w-0 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Хайлт арилгах"
                  className="h-6 w-6 rounded-full hover:opacity-75 flex items-center justify-center text-[var(--ink-soft)] cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => mp3InputRef.current?.click()}
              style={{
                backgroundColor: 'var(--btn-secondary-bg)',
                color: 'var(--btn-secondary-text)',
              }}
              className="h-11 px-3.5 sm:px-4 rounded-full hover:bg-[#912822] hover:text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>MP3</span>
            </button>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[var(--ink-muted)] tabular-nums transition-colors duration-700">
            <span>
              {normalizedQuery
                ? activeGenre === 'Бүгд'
                  ? `Хайлтын үр дүн: ${totalAllMatchedCount} дуу`
                  : `${activeGenre}: ${totalVisibleMatchedCount} дуу (нийт ${totalAllMatchedCount})`
                : `Нийт ${CATALOG_TOTAL_COUNT} дуу · ${GENRE_ORDER.length} ангилал`}
            </span>
            {(normalizedQuery || activeGenre !== 'Бүгд') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveGenre('Бүгд');
                }}
                className="text-[var(--accent-price)] font-semibold hover:underline cursor-pointer"
              >
                Цэвэрлэх
              </button>
            )}
          </div>

          {/* Genre quick-filter chips with live counts (always visible to combine with search) */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar scroll-row-x touch-pan-x">
            {genreChips.map((chip) => {
              const active = activeGenre === chip.label;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setActiveGenre(chip.label)}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--btn-active-bg)',
                          borderColor: 'var(--btn-active-bg)',
                          color: 'var(--btn-active-text)',
                        }
                      : {
                          backgroundColor: 'var(--glass)',
                          borderColor: 'var(--glass-border)',
                          color: 'var(--ink-soft)',
                        }
                  }
                  className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer hover:opacity-92 inline-flex items-center gap-1.5"
                >
                  <span>{chip.label}</span>
                  <span
                    className={`text-[10.5px] tabular-nums font-semibold ${
                      active ? 'opacity-80' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4) UPLOADED MP3 ROW ('Миний MP3') — compact sideways-scrolling disc cards */}
        {filteredMp3s.length > 0 && (
          <section className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[var(--ink)] transition-colors duration-700">
                Миний MP3
              </h2>
              <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums transition-colors duration-700">
                {filteredMp3s.length} дуу
              </span>
            </div>

            <div className="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar scroll-row-x touch-pan-x">
              {filteredMp3s.map((song) => {
                const isActive = isSameSong(playingSong, song);
                const assigned = isSongAssigned(song);
                return (
                  <article
                    key={song.id}
                    style={{
                      backgroundColor:
                        placingSong?.id === song.id ? 'var(--glass-strong)' : 'var(--glass)',
                      borderColor:
                        placingSong?.id === song.id
                          ? 'var(--glass-border-strong)'
                          : 'var(--glass-border)',
                      boxShadow: 'var(--card-shadow)',
                      contain: 'layout style',
                    }}
                    className="snap-start shrink-0 w-[124px] sm:w-[138px] rounded-2xl border p-2.5 flex flex-col items-center gap-2 text-center transition-colors duration-500"
                  >
                    <div className="relative flex items-center justify-center">
                      <div
                        onPointerDown={(e) => beginDiscDrag(e, song, null, false)}
                        className="relative w-16 h-16 sm:w-[74px] sm:h-[74px] cursor-grab active:cursor-grabbing"
                      >
                        <RoundSongDisc
                          song={song}
                          artworkUrl={resolveArtwork(song)}
                          sizeClass="w-16 h-16 sm:w-[74px] sm:h-[74px]"
                          spinning={isActive && isPlayingNow}
                          selected={assigned}
                          active={isActive}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditingVinylSong(song)}
                        aria-label="Зураг тохируулах"
                        style={{
                          backgroundColor: 'var(--glass-strong)',
                          borderColor: 'var(--glass-border)',
                        }}
                        className="absolute -bottom-1 -left-1.5 h-6 w-6 rounded-full border text-[var(--ink)] flex items-center justify-center cursor-pointer shadow-xs"
                      >
                        <ImagePlus className="h-3 w-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteMp3(song.id)}
                        aria-label="Устгах"
                        style={{
                          backgroundColor: 'var(--glass-strong)',
                          borderColor: 'var(--glass-border)',
                        }}
                        className="absolute -bottom-1 -right-1.5 h-6 w-6 rounded-full border text-[var(--ink-soft)] hover:text-[#912822] flex items-center justify-center cursor-pointer shadow-xs"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="w-full min-w-0 space-y-0.5">
                      <p className="text-[12px] font-bold text-[var(--ink)] leading-tight truncate">
                        {song.title}
                      </p>
                      <p className="text-[10.5px] font-medium text-[var(--ink-muted)] truncate">
                        {song.artist}
                      </p>
                    </div>

                    <div className="w-full flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => startSongPlayback(song)}
                        aria-label={`${song.title} тоглуулах`}
                        style={
                          isActive && isPlayingNow
                            ? { backgroundColor: '#912822', color: '#FFFFFF' }
                            : {
                                backgroundColor: 'var(--btn-secondary-bg)',
                                color: 'var(--btn-secondary-text)',
                              }
                        }
                        className="h-7 w-7 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-all hover:opacity-90"
                      >
                        <Play className="h-3 w-3 fill-current ml-0.5" />
                      </button>

                      <button
                        type="button"
                        data-select-song="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          beginTapToPlace(song);
                        }}
                        style={{
                          backgroundColor: 'var(--glass-strong)',
                          borderColor: 'var(--glass-border)',
                        }}
                        className="flex-1 min-w-0 h-7 px-2 rounded-full border hover:bg-[#912822] hover:border-[#912822] hover:text-white text-[var(--ink)] text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                      >
                        Сонгох
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 5) ALL VERIFIED SONGS — incrementally rendered genre rows for fast mobile scrolling */}
        {visibleGenreGroups.length === 0 && (activeGenre !== 'Бүгд' || filteredMp3s.length === 0) ? (
          <div
            style={{
              backgroundColor: 'var(--glass)',
              borderColor: 'var(--glass-border)',
            }}
            className="rounded-2xl border p-6 text-center space-y-2"
          >
            <p className="text-sm font-bold text-[var(--ink)]">
              {searchQuery
                ? activeGenre === 'Бүгд'
                  ? `“${searchQuery}” олдсонгүй`
                  : `${activeGenre} ангилалд “${searchQuery}” олдсонгүй`
                : `${activeGenre} ангилалд дуу олдсонгүй`}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveGenre('Бүгд');
              }}
              className="text-xs font-semibold text-[var(--accent-price)] hover:underline cursor-pointer"
            >
              Бүгдийг харах ({CATALOG_TOTAL_COUNT})
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {visibleGenreGroups.map((group) => {
              const limit = getRowLimit(group.genre);
              const visibleSongs = group.songs.slice(0, limit);
              const remaining = group.songs.length - visibleSongs.length;

              return (
                <section
                  key={group.genre}
                  className="space-y-2.5 min-w-0"
                  style={{ contentVisibility: 'auto', containIntrinsicSize: '0 220px' }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-[var(--ink)] break-words transition-colors duration-700">
                      {group.genre}
                    </h2>
                    <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums shrink-0 whitespace-nowrap transition-colors duration-700">
                      {group.songs.length} дуу
                    </span>
                  </div>

                  <div className="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar scroll-row-x touch-pan-x">
                    {visibleSongs.map((song) => {
                      const isActive = isSameSong(playingSong, song);
                      const assigned = isSongAssigned(song);
                      return (
                        <article
                          key={song.id}
                          style={{
                            backgroundColor:
                              placingSong?.id === song.id ? 'var(--glass-strong)' : 'var(--glass)',
                            borderColor:
                              placingSong?.id === song.id
                                ? 'var(--glass-border-strong)'
                                : 'var(--glass-border)',
                            boxShadow: 'var(--card-shadow)',
                            contain: 'layout style',
                          }}
                          className={`snap-start shrink-0 w-[118px] sm:w-[134px] rounded-2xl border p-2.5 flex flex-col items-center gap-2 text-center transition-colors duration-500 ${
                            placingSong?.id === song.id ? 'ring-2 ring-[#912822]/45' : ''
                          }`}
                        >
                          <div
                            onPointerDown={(e) => beginDiscDrag(e, song, null, false)}
                            className="relative w-16 h-16 sm:w-[74px] sm:h-[74px] shrink-0 cursor-grab active:cursor-grabbing"
                          >
                            <RoundSongDisc
                              song={song}
                              artworkUrl={resolveArtwork(song)}
                              sizeClass="w-16 h-16 sm:w-[74px] sm:h-[74px]"
                              spinning={isActive && isPlayingNow}
                              selected={assigned}
                              active={isActive}
                            />
                          </div>

                          <div className="w-full min-w-0 space-y-0.5">
                            <p className="text-[12px] font-bold text-[var(--ink)] leading-tight truncate transition-colors duration-700">
                              {song.title}
                            </p>
                            <p className="text-[10.5px] font-medium text-[var(--ink-muted)] truncate transition-colors duration-700">
                              {song.artist}
                            </p>
                          </div>

                          <div className="w-full flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => startSongPlayback(song)}
                              aria-label={`${song.title} тоглуулах`}
                              style={
                                isActive && isPlayingNow
                                  ? { backgroundColor: '#912822', color: '#FFFFFF' }
                                  : {
                                      backgroundColor: 'var(--btn-secondary-bg)',
                                      color: 'var(--btn-secondary-text)',
                                    }
                              }
                              className="h-7 w-7 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-all hover:opacity-90"
                            >
                              <Play className="h-3 w-3 fill-current ml-0.5" />
                            </button>

                            <button
                              type="button"
                              data-select-song="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                beginTapToPlace(song);
                              }}
                              style={{
                                backgroundColor: 'var(--glass-strong)',
                                borderColor: 'var(--glass-border)',
                              }}
                              className="flex-1 min-w-0 h-7 px-2 rounded-full border hover:bg-[#912822] hover:border-[#912822] hover:text-white text-[var(--ink)] text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                            >
                              Сонгох
                            </button>
                          </div>
                        </article>
                      );
                    })}

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => loadMoreInGenre(group.genre, group.songs.length)}
                        aria-label={`${group.genre} ангилалд цааш ${Math.min(remaining, ROW_LOAD_STEP)} дуу үзэх`}
                        style={{
                          backgroundColor: 'var(--glass)',
                          borderColor: 'var(--glass-border)',
                          boxShadow: 'var(--card-shadow)',
                        }}
                        className="snap-start shrink-0 w-[112px] sm:w-[126px] rounded-2xl border border-dashed p-3 flex flex-col items-center justify-center gap-2 text-center text-[var(--ink)] hover:border-[var(--glass-border-strong)] hover:opacity-92 transition-colors cursor-pointer"
                      >
                        <span
                          style={{
                            backgroundColor: 'var(--glass-strong)',
                            borderColor: 'var(--glass-border)',
                          }}
                          className="h-11 w-11 rounded-full border flex items-center justify-center"
                        >
                          <Plus className="h-5 w-5" />
                        </span>
                        <span className="text-xs font-bold leading-tight">Цааш үзэх</span>
                        <span className="text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
                          +{remaining}
                        </span>
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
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
            insertSongWithLabel(song, label);
            setEditingVinylSong(null);
          }}
        />
      )}
    </div>
  );
}
