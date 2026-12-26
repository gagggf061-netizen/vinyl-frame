import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Disc3,
  ImagePlus,
  Lightbulb,
  Pause,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { buildWaveform, formatDuration } from '../data/catalog';
import {
  buildTrackEmbedUrl,
  getCachedTrackArtwork,
  MONGOLIAN_TRACKS,
  useTrackArtworks,
} from '../data/mongolianTracks';
import type { DiscAssignments, FrameBackgroundState, FrameProduct, Song } from '../types';
import { ambientVinylPlayer } from '../utils/ambientAudio';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';
import { AssignedDiscArtwork, BlankVinylDisc, VinylDiscPreview } from './VinylDiscPreview';
import { CustomLabelData, VinylLabelEditorModal } from './VinylLabelEditorModal';

const MP3_STORAGE_KEY = 'vinyl_frame_uploaded_mp3_meta_v1';
const DRAG_THRESHOLD_PX = 6;

type DropTarget = 'big' | number | null;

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
  song: Song;
  sourceSlot: number | null;
  startX: number;
  startY: number;
}

interface ActiveDrag {
  pointerId: number;
  song: Song;
  sourceSlot: number | null;
  startX: number;
  startY: number;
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

function SmallSongDisc({
  song,
  artworkUrl,
  sizeClass = 'w-11 h-11',
  spinning = false,
}: {
  song: Song;
  artworkUrl?: string;
  sizeClass?: string;
  spinning?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = song.customLabelUrl || artworkUrl || song.artworkUrl || undefined;
  const showImage = Boolean(src && failedSrc !== src);

  return (
    <div
      className={`relative rounded-full aspect-square shrink-0 overflow-hidden flex items-center justify-center border border-black/15 shadow-sm select-none ${sizeClass}`}
      style={{
        background:
          'repeating-radial-gradient(circle at center, #141416 0px, #141416 2px, #2A2A2E 3px, #161618 4px)',
      }}
    >
      <div
        className={`relative w-full h-full rounded-full flex items-center justify-center ${
          spinning ? 'animate-vinyl-play' : ''
        }`}
      >
        <div
          className="relative w-[78%] h-[78%] rounded-full overflow-hidden flex items-center justify-center border border-white/35"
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
            <span className="text-xs font-bold text-white/95 select-none">
              {getTitleInitial(song.title)}
            </span>
          )}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-[16%] h-[16%] rounded-full bg-[#F2EFE9]/95 border border-black/30"
        />
      </div>
    </div>
  );
}

export function SongPickerWindow({
  selectedFrame,
  assignments,
  onUpdateAssignments,
  uploadedCoverUrl,
  frameBackground,
  onBack,
}: SongPickerWindowProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedSongs, setUploadedSongs] = useState<Song[]>(() => loadSavedMp3s());
  const [currentSong, setCurrentSong] = useState<Song>(MONGOLIAN_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showEmbedPreview, setShowEmbedPreview] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(MONGOLIAN_TRACKS[0].durationSec || 200);
  const [manualLightOn, setManualLightOn] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingVinylSong, setEditingVinylSong] = useState<Song | null>(null);

  // Pointer-based drag-and-drop onto the real frame photo
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [hoverTarget, setHoverTarget] = useState<DropTarget>(null);
  const [snappingSlot, setSnappingSlot] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);
  const bigDiscElRef = useRef<HTMLButtonElement | null>(null);
  const slotElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const progressTimerRef = useRef<number | null>(null);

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
  const playTrackRef = useRef<(song: Song) => void>(() => {});

  // Lazy-fetch real oEmbed artwork for all 27 Mongolian songs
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

  const isLightOn = manualLightOn || isPlaying || showEmbedPreview;
  const isDiscSpinning = isPlaying || showEmbedPreview;

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3000);
  };
  showNoticeRef.current = showNotice;

  const triggerSnap = (slot: number) => {
    setSnappingSlot(slot);
    if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    snapTimerRef.current = window.setTimeout(() => setSnappingSlot(null), 500);
  };

  // Stop ambient audio cleanly on unmount (returning to main page)
  useEffect(() => {
    return () => {
      ambientVinylPlayer.pause();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    };
  }, []);

  // Reset selected target slot if frame type shrinks
  useEffect(() => {
    if (selectedSlot !== null && selectedSlot >= selectedFrame.discCount) {
      setSelectedSlot(null);
    }
  }, [selectedFrame.discCount, selectedSlot]);

  // Persist MP3 metadata list safely (strip blob URLs)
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

  // Unified playback engine: MP3 uses <audio>, Mongolian tracks use ambient audio + optional embed preview
  useEffect(() => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }

    const audio = audioRef.current;

    if (showEmbedPreview) {
      ambientVinylPlayer.pause();
      if (audio) {
        try {
          audio.pause();
        } catch {
          // Ignore
        }
      }
      return;
    }

    if (!isPlaying) {
      ambientVinylPlayer.pause();
      if (audio) {
        try {
          audio.pause();
        } catch {
          // Ignore
        }
      }
      return;
    }

    if (currentSong.source === 'mp3' && currentSong.audioUrl && audio) {
      ambientVinylPlayer.pause();
      try {
        if (audio.src !== currentSong.audioUrl) {
          audio.src = currentSong.audioUrl;
        }
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => setIsPlaying(false));
        }
      } catch {
        setIsPlaying(false);
      }
      return;
    }

    // Track preview via gentle ambient audio + smooth progress bar (avoiding double audio)
    if (audio) {
      try {
        audio.pause();
      } catch {
        // Ignore
      }
    }
    void ambientVinylPlayer.play();
    const maxSec = Math.max(1, currentSong.durationSec || 200);
    progressTimerRef.current = window.setInterval(() => {
      setCurrentTime((prev) => (prev + 0.5 >= maxSec ? 0 : prev + 0.5));
    }, 500);

    return () => {
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    };
  }, [isPlaying, showEmbedPreview, currentSong.id, currentSong.source, currentSong.audioUrl, currentSong.durationSec]);

  const playSong = (song: Song) => {
    const nextDuration = Math.max(1, song.durationSec || 200);
    setCurrentSong(song);
    setCurrentTime(0);
    setDuration(nextDuration);
    if (song.source === 'mp3') {
      setShowEmbedPreview(false);
      if (song.audioUrl) {
        setIsPlaying(true);
      } else {
        setIsPlaying(false);
        showNotice('Энэ MP3 файлыг дахин оруулан тоглуулна уу.');
      }
    } else {
      setIsPlaying(!showEmbedPreview);
    }
  };
  playTrackRef.current = playSong;

  // Global pointer drag-and-drop onto the REAL frame photo (big disc or any small slot)
  useEffect(() => {
    const detectTarget = (x: number, y: number): DropTarget => {
      const count = maxDiscsRef.current;
      // Check small disc slots first for precision
      for (let i = 0; i < count; i++) {
        const el = slotElsRef.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const dist = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (dist <= r.width / 2 + 12) return i;
      }
      // Check big disc
      const bigEl = bigDiscElRef.current;
      if (bigEl) {
        const r = bigEl.getBoundingClientRect();
        const dist = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (dist <= r.width / 2 + 14) return 'big';
      }
      // If dropped anywhere else inside the frame photo, snap to first empty slot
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
        playTrackRef.current(drag.song);
        showNoticeRef.current(`Том пянз дээр "${drag.song.title}" тоглож эхэллээ`);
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
          showNoticeRef.current(`#${drag.sourceSlot + 1} ↔ #${target + 1} дискний байр солилоо`);
        } else {
          next[target] = moving;
          delete next[drag.sourceSlot];
          showNoticeRef.current(`"${moving.title}" #${target + 1} диск рүү шилжлээ`);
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
        onUpdateAssignmentsRef.current(next);
        triggerSnap(target);
        showNoticeRef.current(`"${enriched.title}" #${target + 1} диск рүү шилжлээ`);
        return;
      }

      next[target] = enriched;
      onUpdateAssignmentsRef.current(next);
      triggerSnap(target);
      showNoticeRef.current(
        occupant
          ? `#${target + 1} дискэнд "${enriched.title}" солилоо`
          : `#${target + 1} дискэнд "${enriched.title}" нэмэгдлээ`
      );
    };

    const onPointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      const active = activeDragRef.current;
      if (!pending && !active) return;
      const id = active ? active.pointerId : pending!.pointerId;
      if (e.pointerId !== id) return;

      pointerPosRef.current = { x: e.clientX, y: e.clientY };

      if (!active && pending) {
        if (Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY) < DRAG_THRESHOLD_PX) {
          return;
        }
        const promoted: ActiveDrag = { ...pending };
        activeDragRef.current = promoted;
        pendingDragRef.current = null;
        setActiveDrag(promoted);
        setHoverSafe(detectTarget(e.clientX, e.clientY));
        if (e.cancelable) e.preventDefault();
        window.requestAnimationFrame(() => updateGhost(e.clientX, e.clientY));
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
        pendingDragRef.current = null;
        return;
      }
      if (!active || e.pointerId !== active.pointerId) return;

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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, []);

  const beginDiscDrag = (
    e: React.PointerEvent,
    song: Song,
    sourceSlot: number | null = null
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element | null)?.closest('[data-slot-remove]')) return;
    pointerPosRef.current = { x: e.clientX, y: e.clientY };
    pendingDragRef.current = {
      pointerId: e.pointerId,
      song,
      sourceSlot,
      startX: e.clientX,
      startY: e.clientY,
    };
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

    // Update label in place for already-assigned MP3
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
          if (currentSong.id === song.id) setCurrentSong(updated);
          triggerSnap(i);
          showNotice(`"${song.title}" пянзны зураг шинэчлэгдлээ`);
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
      if (currentSong.id === song.id) setCurrentSong(enriched);
    }

    showNotice(`#${targetSlot + 1} дискэнд "${song.title}" нэмэгдлээ`);
  };

  const removeSlot = (slotIdx: number) => {
    const next: DiscAssignments = { ...assignments };
    const removed = next[slotIdx];
    delete next[slotIdx];
    onUpdateAssignments(next);
    if (removed) showNotice(`"${removed.title}" жаазнаас хасагдлаа`);
  };

  const handleBigDiscClick = () => {
    if (performance.now() < suppressClickUntilRef.current) return;
    if (showEmbedPreview) {
      setShowEmbedPreview(false);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleSmallDiscClick = (slotIdx: number) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    const existing = assignments[slotIdx];
    if (existing) {
      if (isSameSong(currentSong, existing)) {
        setIsPlaying((p) => !p);
      } else {
        playSong(existing);
      }
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    setSelectedSlot(slotIdx);
    showNotice(`#${slotIdx + 1} хоосон диск сонголоо — дуугаа товшино уу`);
  };

  const handleTogglePlay = () => {
    if (showEmbedPreview) {
      setShowEmbedPreview(false);
      setIsPlaying(true);
      return;
    }
    if (currentSong.source === 'mp3' && !currentSong.audioUrl) {
      showNotice('Энэ MP3 файлыг дахин оруулан тоглуулна уу.');
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleToggleEmbedPreview = () => {
    if (showEmbedPreview) {
      setShowEmbedPreview(false);
      return;
    }
    setIsPlaying(false);
    setShowEmbedPreview(true);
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

  const filteredTracks = useMemo(
    () => MONGOLIAN_TRACKS.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery]
  );

  const allSelectableSongs = useMemo(
    () => [...uploadedSongs, ...MONGOLIAN_TRACKS],
    [uploadedSongs]
  );

  const handlePrevTrack = () => {
    const idx = allSelectableSongs.findIndex((s) => isSameSong(s, currentSong));
    const prevIdx = idx <= 0 ? allSelectableSongs.length - 1 : idx - 1;
    playSong(allSelectableSongs[prevIdx]);
  };

  const handleNextTrack = () => {
    const idx = allSelectableSongs.findIndex((s) => isSameSong(s, currentSong));
    const nextIdx = (idx + 1) % allSelectableSongs.length;
    playSong(allSelectableSongs[nextIdx]);
  };

  const handleSeek = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextTime = clamped * duration;
    setCurrentTime(nextTime);
    if (currentSong.source === 'mp3' && audioRef.current) {
      try {
        audioRef.current.currentTime = nextTime;
      } catch {
        // Ignore
      }
    }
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
      playSong(newSongs[0]);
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
    if (currentSong.id === songId) {
      setIsPlaying(false);
      setCurrentSong(MONGOLIAN_TRACKS[0]);
    }
    showNotice('MP3 файл устгагдлаа');
  };

  const currentArtUrl = resolveArtwork(currentSong);
  const currentAssigned = isSongAssigned(currentSong);
  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const currentEmbedUrl = currentSong.spotifyTrackId
    ? buildTrackEmbedUrl(currentSong.spotifyTrackId)
    : null;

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

      {/* Hidden HTML5 audio element for uploaded MP3 playback */}
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          if (currentSong.source === 'mp3') setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          if (currentSong.source === 'mp3') handleNextTrack();
        }}
        onError={() => {
          if (currentSong.source === 'mp3') setIsPlaying(false);
        }}
      />

      {/* Floating round disc ghost during pointer drag */}
      {activeDrag && (
        <div
          ref={ghostRef}
          aria-hidden="true"
          className="fixed left-0 top-0 z-[90] pointer-events-none will-change-transform flex flex-col items-center gap-1"
          style={{
            transform: `translate3d(${pointerPosRef.current.x}px, ${pointerPosRef.current.y}px, 0) translate(-50%, -50%) scale(1.06)`,
          }}
        >
          <SmallSongDisc
            song={activeDrag.song}
            artworkUrl={resolveArtwork(activeDrag.song)}
            sizeClass="w-16 h-16"
          />
          <span className="max-w-[140px] truncate rounded-full bg-[#141413]/92 text-white px-2.5 py-0.5 text-[10px] font-semibold shadow-md">
            {activeDrag.song.title}
          </span>
        </div>
      )}

      {/* Minimal Cream Top Bar */}
      <header className="sticky top-0 z-30 w-full bg-[#F2EFE9]/95 backdrop-blur-sm border-b border-black/10">
        <div className="max-w-[760px] mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              ambientVinylPlayer.pause();
              setIsPlaying(false);
              setShowEmbedPreview(false);
              onBack();
            }}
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

      {/* Main Single-Column Cream Content */}
      <main className="w-full max-w-[760px] mx-auto px-3.5 sm:px-6 pt-5 space-y-5">
        {/* Toast Notice */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] w-[min(92vw,380px)] rounded-2xl bg-[#141413]/95 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-center shadow-xl"
          >
            {notice}
          </div>
        )}

        {/* 1) LARGE REAL FRAME PHOTO WITH BACKLIGHT GLOW & OVERLAID DISCS */}
        <section className="space-y-2.5">
          <div className="relative w-full mx-auto">
            {/* Warm backlight glow when playing (or manual light on) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-500 will-change-[opacity] ${
                isLightOn ? 'opacity-100 animate-backlight-pulse' : 'opacity-0'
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
                isLightOn
                  ? 'shadow-[0_0_28px_rgba(255,180,76,0.72),0_18px_46px_rgba(0,0,0,0.28)]'
                  : 'shadow-[0_18px_42px_rgba(0,0,0,0.2)]'
              } ${activeDrag ? 'ring-2 ring-[#912822]/40' : ''}`}
            >
              {/* Real frame photo asset */}
              <img
                src={selectedFrame.imageUrl}
                alt={selectedFrame.name}
                draggable={false}
                className="w-full h-full object-cover block pointer-events-none"
              />

              {/* Inner custom backing layer */}
              <FrameInnerBackgroundLayer frame={selectedFrame} background={frameBackground} />

              {/* Big spinning vinyl disc on the frame photo */}
              <button
                ref={bigDiscElRef}
                type="button"
                onClick={handleBigDiscClick}
                aria-label={isDiscSpinning ? 'Том пянз зогсоох' : 'Том пянз тоглуулах'}
                style={{
                  left: `${selectedFrame.bigDisc.cx}%`,
                  top: `${selectedFrame.bigDisc.cy}%`,
                  width: `${selectedFrame.bigDisc.width}%`,
                }}
                className={`absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden cursor-pointer focus:outline-none transition-transform duration-200 ${
                  hoverTarget === 'big' ? 'scale-105 ring-3 ring-[#912822]' : ''
                }`}
              >
                <VinylDiscPreview
                  labelImageUrl={currentArtUrl}
                  isPlaying={isDiscSpinning}
                  sizeClass="w-full h-full"
                />
              </button>

              {/* All small discs overlaid directly on the real frame photo (NO text on discs) */}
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
                          onPointerDown={(e) => beginDiscDrag(e, assigned, idx)}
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
                          aria-label={`${assigned.title} хасах`}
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
            {activeDrag
              ? 'Жаазны дурын дискэн дээр тавиарай'
              : 'Дуугаа чирж жааз руу оруулах эсвэл доорх жагсаалтаас сонгоно уу'}
          </p>
        </section>

        {/* 2) CLEAN SIMPLE CREAM PLAYER CARD */}
        <section className="rounded-2xl border border-black/10 bg-white p-3.5 sm:p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0">
              <VinylDiscPreview
                labelImageUrl={currentArtUrl}
                isPlaying={isDiscSpinning}
                sizeClass="w-full h-full"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm sm:text-base font-bold text-[#141413] leading-tight truncate">
                {currentSong.title}
              </p>
              <p className="text-xs text-[#525250] truncate mt-0.5">{currentSong.artist}</p>

              {/* Progress Bar */}
              {!showEmbedPreview && (
                <div className="mt-2 space-y-1">
                  <button
                    type="button"
                    aria-label="Дууны байрлал сонгох"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      handleSeek((e.clientX - rect.left) / Math.max(1, rect.width));
                    }}
                    className="block w-full h-1.5 rounded-full bg-[#E5E3DD] overflow-hidden cursor-pointer"
                  >
                    <span
                      className="block h-full rounded-full bg-[#912822] transition-all duration-200"
                      style={{ width: `${progressRatio * 100}%` }}
                    />
                  </button>
                  <div className="flex items-center justify-between text-[10px] font-medium text-[#6B6B68] tabular-nums">
                    <span>{formatDuration(currentTime)}</span>
                    <span>{formatDuration(duration)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Transport Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevTrack}
                aria-label="Өмнөх дуу"
                className="h-9 w-9 rounded-full border border-black/14 bg-[#F7F5F0] hover:bg-[#ECEAE4] text-[#141413] flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isDiscSpinning ? 'Зогсоох' : 'Тоглуулах'}
                className="h-10 px-4 rounded-full bg-[#141413] hover:bg-[#912822] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isDiscSpinning ? (
                  <>
                    <Pause className="h-4 w-4 fill-current" />
                    <span>Зогсоох</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                    <span>Тоглуулах</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleNextTrack}
                aria-label="Дараагийн дуу"
                className="h-9 w-9 rounded-full border border-black/14 bg-[#F7F5F0] hover:bg-[#ECEAE4] text-[#141413] flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            {/* Select / Embed preview actions */}
            <div className="flex items-center gap-1.5">
              {currentEmbedUrl && (
                <button
                  type="button"
                  onClick={handleToggleEmbedPreview}
                  aria-pressed={showEmbedPreview}
                  className={`h-9 px-3 rounded-full text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    showEmbedPreview
                      ? 'bg-[#141413] border-[#141413] text-white'
                      : 'bg-white border-black/18 text-[#141413] hover:border-[#141413]'
                  }`}
                >
                  <Disc3 className="h-3.5 w-3.5" />
                  <span>{showEmbedPreview ? 'Хаах' : 'Хэсэг'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => insertSongToFrame(currentSong)}
                className={`h-9 px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  currentAssigned
                    ? 'bg-[#EAE7E0] text-[#454542]'
                    : 'bg-[#912822] hover:bg-[#761E19] text-white'
                }`}
              >
                {currentAssigned ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{currentAssigned ? 'Нэмсэн' : 'Жаазанд'}</span>
              </button>
            </div>
          </div>

          {/* Optional compact embed preview player (pauses ambient/MP3 playback to prevent double audio) */}
          {showEmbedPreview && currentEmbedUrl && (
            <div className="w-full overflow-hidden rounded-xl bg-[#141413]">
              <iframe
                key={currentEmbedUrl}
                title={`${currentSong.title} — урьдчилан сонсох`}
                src={currentEmbedUrl}
                width="100%"
                height="80"
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="block w-full border-0 rounded-xl"
              />
            </div>
          )}
        </section>

        {/* 3) SEARCH + MULTI-MP3 UPLOAD */}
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
                aria-label="Цэвэрлэх"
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
            <span>MP3 оруулах</span>
          </button>
        </section>

        {/* 4) MY MP3 — compact horizontal row cards */}
        {filteredMp3s.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#141413]">Миний MP3 ({filteredMp3s.length})</h2>
            </div>

            <div className="space-y-2">
              {filteredMp3s.map((song) => {
                const isActive = isSameSong(currentSong, song);
                const assigned = isSongAssigned(song);
                return (
                  <div
                    key={song.id}
                    className={`w-full rounded-2xl border bg-white px-2.5 py-2 flex items-center gap-2.5 min-w-0 transition-colors ${
                      isActive ? 'border-[#912822] bg-[#FFFDF9]' : 'border-black/10'
                    }`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => beginDiscDrag(e, song, null)}
                      onClick={() => playSong(song)}
                      aria-label={`${song.title} диск чирэх эсвэл тоглуулах`}
                      className="touch-none shrink-0 rounded-full cursor-grab active:cursor-grabbing"
                    >
                      <SmallSongDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive && isDiscSpinning}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => playSong(song)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-[13px] font-bold text-[#141413] truncate leading-tight">
                        {song.title}
                      </p>
                      <p className="text-[11px] text-[#525250] truncate mt-0.5">
                        {formatDuration(song.durationSec)} · MP3
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingVinylSong(song)}
                      aria-label="Зураг тохируулах"
                      className="h-8 w-8 rounded-full border border-black/14 bg-[#F7F5F0] hover:bg-white text-[#141413] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteMp3(song.id)}
                      aria-label="Устгах"
                      className="h-8 w-8 rounded-full border border-black/14 bg-[#F7F5F0] hover:bg-[#FEE2E2] hover:text-[#912822] text-[#525250] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => insertSongToFrame(song)}
                      className={`h-8 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer ${
                        assigned
                          ? 'bg-[#EAE7E0] text-[#454542]'
                          : 'bg-[#912822] hover:bg-[#761E19] text-white'
                      }`}
                    >
                      {assigned && <Check className="h-3 w-3" />}
                      <span>{assigned ? 'Авсан' : 'Сонгох'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 5) ALL 27 MONGOLIAN SONGS — compact horizontal row cards */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#141413]">
              Монгол дуунууд ({filteredTracks.length})
            </h2>
            <span className="text-[11px] font-medium text-[#6B6B68]">Дискээ чирж эсвэл дарж нэмнэ үү</span>
          </div>

          {filteredTracks.length === 0 ? (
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
            <div className="space-y-2">
              {filteredTracks.map((song) => {
                const isActive = isSameSong(currentSong, song);
                const assigned = isSongAssigned(song);
                return (
                  <div
                    key={song.id}
                    className={`w-full rounded-2xl border bg-white px-2.5 py-2 flex items-center gap-2.5 min-w-0 transition-colors ${
                      isActive ? 'border-[#912822] bg-[#FFFDF9] shadow-xs' : 'border-black/10 hover:border-black/22'
                    }`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => beginDiscDrag(e, song, null)}
                      onClick={() => playSong(song)}
                      aria-label={`${song.title} диск чирэх эсвэл тоглуулах`}
                      className="touch-none shrink-0 rounded-full cursor-grab active:cursor-grabbing focus:outline-none"
                    >
                      <SmallSongDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive && isDiscSpinning}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isActive && !showEmbedPreview) {
                          setIsPlaying((p) => !p);
                        } else {
                          playSong(song);
                        }
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-[13px] font-bold text-[#141413] truncate leading-tight">
                        {song.title}
                      </p>
                      <p className="text-[11px] text-[#525250] truncate mt-0.5">{song.artist}</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isActive && !showEmbedPreview) {
                          setIsPlaying((p) => !p);
                        } else {
                          playSong(song);
                        }
                      }}
                      aria-label={isActive && isDiscSpinning ? 'Зогсоох' : 'Тоглуулах'}
                      className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isActive && isDiscSpinning
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#F4F2EC] hover:bg-[#141413] text-[#141413] hover:text-white'
                      }`}
                    >
                      {isActive && isDiscSpinning ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => insertSongToFrame(song)}
                      className={`h-8 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                        assigned
                          ? 'bg-[#EAE7E0] text-[#454542]'
                          : 'bg-[#912822] hover:bg-[#761E19] text-white'
                      }`}
                    >
                      {assigned && <Check className="h-3 w-3 shrink-0" />}
                      <span>{assigned ? 'Авсан' : 'Сонгох'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Optional Vinyl Center Label Editor for uploaded MP3 discs */}
      {editingVinylSong && (
        <VinylLabelEditorModal
          song={editingVinylSong}
          isPlaying={isSameSong(currentSong, editingVinylSong) && isDiscSpinning}
          onTogglePlay={() => {
            if (!isSameSong(currentSong, editingVinylSong)) {
              playSong(editingVinylSong);
            } else {
              setIsPlaying((p) => !p);
            }
          }}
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
