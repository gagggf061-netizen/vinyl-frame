import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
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
import { CustomLabelData, VinylLabelEditorModal } from './VinylLabelEditorModal';

const MP3_STORAGE_KEY = 'vinyl_frame_uploaded_mp3_meta_v1';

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

interface RoundVinylDiscProps {
  song: Song;
  artworkUrl?: string;
  sizeClass?: string;
  spinning?: boolean;
  selected?: boolean;
  active?: boolean;
  showCenterHole?: boolean;
  className?: string;
}

function RoundVinylDisc({
  song,
  artworkUrl,
  sizeClass = 'w-full aspect-square',
  spinning = false,
  selected = false,
  active = false,
  showCenterHole = true,
  className = '',
}: RoundVinylDiscProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = song.customLabelUrl || artworkUrl || song.artworkUrl || undefined;
  const showImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);
  const initial = getTitleInitial(song.title);

  return (
    <div
      className={`relative rounded-full aspect-square shrink-0 overflow-hidden select-none flex items-center justify-center transition-all duration-300 ${sizeClass} ${
        selected
          ? 'ring-3 ring-[#2563EB] shadow-[0_0_0_4px_rgba(59,130,246,0.22),0_12px_26px_rgba(29,78,216,0.28)]'
          : active
            ? 'ring-2 ring-[#38BDF8] shadow-[0_0_0_4px_rgba(56,189,248,0.24),0_10px_24px_rgba(2,132,199,0.25)]'
            : 'ring-1 ring-white/80 shadow-[0_10px_24px_rgba(15,41,66,0.18)]'
      } ${className}`}
      style={{
        background:
          'repeating-radial-gradient(circle at center, #0F172A 0px, #0F172A 2px, #1E293B 3px, #111827 4.5px)',
      }}
    >
      {/* Spinning disc inner layer */}
      <div
        className={`relative w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
          spinning ? 'sw-disc-spin' : ''
        }`}
      >
        {/* Outer vinyl sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'conic-gradient(from 40deg, rgba(255,255,255,0.26) 0deg, transparent 48deg, rgba(186,230,253,0.18) 190deg, transparent 250deg)',
          }}
        />

        {/* Artwork circle inside grooves */}
        <div
          className="relative z-10 w-[82%] h-[82%] rounded-full overflow-hidden flex items-center justify-center border border-white/45 shadow-inner"
          style={
            showImage
              ? undefined
              : {
                  background: `radial-gradient(circle at 28% 24%, ${song.sleeveAccent} 0%, ${song.sleeveBg} 64%, #0F2942 100%)`,
                }
          }
        >
          {showImage ? (
            <img
              src={resolvedSrc}
              alt={song.title}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setFailedSrc(resolvedSrc || null)}
              className="w-full h-full object-cover pointer-events-none"
            />
          ) : (
            <span className="font-bold text-white/95 drop-shadow-sm select-none text-[clamp(0.95rem,2.4vw,1.45rem)] leading-none">
              {initial}
            </span>
          )}
        </div>

        {/* Center spindle hole */}
        {showCenterHole && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 w-[16%] h-[16%] rounded-full bg-white/90 border border-[#0F2942]/30 shadow-inner flex items-center justify-center"
          >
            <span className="w-[42%] h-[42%] rounded-full bg-[#0F2942]/80" />
          </span>
        )}
      </div>
    </div>
  );
}

export function SongPickerWindow({
  selectedFrame,
  assignments,
  onUpdateAssignments,
  uploadedCoverUrl,
  onBack,
}: SongPickerWindowProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedSongs, setUploadedSongs] = useState<Song[]>(() => loadSavedMp3s());
  const [previewSong, setPreviewSong] = useState<Song | null>(null);
  const [isMp3Playing, setIsMp3Playing] = useState(false);
  const [mp3Time, setMp3Time] = useState(0);
  const [mp3Duration, setMp3Duration] = useState(0);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'warn' | 'ok' } | null>(
    null
  );
  const [editingVinylSong, setEditingVinylSong] = useState<Song | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Lazy-fetch real oEmbed thumbnails for all 27 Mongolian tracks
  const artworkMap = useTrackArtworks(MONGOLIAN_TRACKS);

  // Lock body scroll while window feels like a dedicated modal app
  useEffect(() => {
    const prev = document.body.style.overflowX;
    document.body.style.overflowX = 'clip';
    return () => {
      document.body.style.overflowX = prev;
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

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

  // Sync HTML5 audio playback for uploaded MP3 previews
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!previewSong || previewSong.source !== 'mp3' || !previewSong.audioUrl || !isMp3Playing) {
      try {
        audio.pause();
      } catch {
        // Ignore
      }
      return;
    }
    try {
      if (audio.src !== previewSong.audioUrl) {
        audio.src = previewSong.audioUrl;
      }
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => setIsMp3Playing(false));
      }
    } catch {
      setIsMp3Playing(false);
    }
  }, [previewSong, isMp3Playing]);

  const showNotice = (text: string, tone: 'info' | 'warn' | 'ok' = 'info') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const resolveArtwork = (song: Song): string | undefined => {
    if (song.customLabelUrl) return song.customLabelUrl;
    if (song.source === 'mp3') return song.artworkUrl || uploadedCoverUrl || undefined;
    if (song.spotifyTrackId) {
      return artworkMap[song.spotifyTrackId] || getCachedTrackArtwork(song.spotifyTrackId) || song.artworkUrl;
    }
    return song.artworkUrl;
  };

  const assignedList = useMemo(() => {
    const items: Array<{ slot: number; song: Song }> = [];
    for (let i = 0; i < selectedFrame.discCount; i++) {
      const s = assignments[i];
      if (s) items.push({ slot: i, song: s });
    }
    return items;
  }, [assignments, selectedFrame.discCount]);

  const assignedIds = useMemo(() => {
    const set = new Set<string>();
    assignedList.forEach(({ song }) => {
      set.add(song.id);
      if (song.spotifyTrackId) set.add(`mn-track-${song.spotifyTrackId}`);
    });
    return set;
  }, [assignedList]);

  const isSongSelected = (song: Song): boolean =>
    assignedIds.has(song.id) ||
    Boolean(song.spotifyTrackId && assignedIds.has(`mn-track-${song.spotifyTrackId}`));

  const assignedCount = assignedList.length;
  const maxDiscs = selectedFrame.discCount;

  // Local live search filtering across ALL sections
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesQuery = (song: Song): boolean => {
    if (!normalizedQuery) return true;
    return (
      song.title.toLowerCase().includes(normalizedQuery) ||
      song.artist.toLowerCase().includes(normalizedQuery) ||
      song.genre.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredTracks = useMemo(
    () => MONGOLIAN_TRACKS.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery]
  );

  const filteredMp3s = useMemo(
    () => uploadedSongs.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uploadedSongs, normalizedQuery]
  );

  // Curated section slices when not searching; live filtered slices when searching
  const carouselSongs = useMemo(
    () => (normalizedQuery ? filteredTracks.slice(0, 8) : MONGOLIAN_TRACKS.slice(0, 8)),
    [normalizedQuery, filteredTracks]
  );

  const newReleaseSongs = useMemo(
    () => (normalizedQuery ? filteredTracks.slice(0, 8) : MONGOLIAN_TRACKS.slice(8, 16)),
    [normalizedQuery, filteredTracks]
  );

  const trendingSongs = useMemo(
    () => (normalizedQuery ? filteredTracks.slice(0, 8) : MONGOLIAN_TRACKS.slice(16, 24)),
    [normalizedQuery, filteredTracks]
  );

  const handlePreviewTap = (song: Song) => {
    const isSame = previewSong?.id === song.id;
    setPreviewSong(song);
    if (song.source === 'mp3' && song.audioUrl) {
      if (isSame) {
        setIsMp3Playing((p) => !p);
      } else {
        setMp3Time(0);
        setMp3Duration(song.durationSec || 0);
        setIsMp3Playing(true);
      }
    } else {
      setIsMp3Playing(false);
    }
  };

  const handleInsertSong = (song: Song, labelOverride?: CustomLabelData) => {
    if (isSongSelected(song) && !labelOverride) {
      showNotice(`"${song.title}" аль хэдийн жаазанд сонгогдсон байна.`, 'warn');
      return;
    }

    // If re-saving label for an already-assigned MP3, update it in place
    if (labelOverride) {
      const existingEntry = assignedList.find((item) => item.song.id === song.id);
      if (existingEntry) {
        const updatedSong: Song = {
          ...song,
          artworkUrl: resolveArtwork(song),
          customLabelUrl: labelOverride.customLabelUrl,
          customLabelZoom: labelOverride.customLabelZoom,
          customLabelOffsetX: labelOverride.customLabelOffsetX,
          customLabelOffsetY: labelOverride.customLabelOffsetY,
        };
        onUpdateAssignments({
          ...assignments,
          [existingEntry.slot]: updatedSong,
        });
        showNotice(`"${song.title}" пянзны зураг шинэчлэгдлээ.`, 'ok');
        return;
      }
    }

    // Find next empty slot
    let targetSlot = -1;
    for (let i = 0; i < maxDiscs; i++) {
      if (!assignments[i]) {
        targetSlot = i;
        break;
      }
    }

    if (targetSlot === -1) {
      showNotice(
        `Бүх ${maxDiscs} диск дүүрсэн байна. Дээрээс нэгийг × дарж хасаад дахин сонгоно уу.`,
        'warn'
      );
      return;
    }

    const resolvedArt = resolveArtwork(song);
    const enrichedSong: Song = {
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
      [targetSlot]: enrichedSong,
    });

    if (labelOverride) {
      setUploadedSongs((prev) => prev.map((s) => (s.id === song.id ? enrichedSong : s)));
      if (previewSong?.id === song.id) setPreviewSong(enrichedSong);
    }

    showNotice(`#${targetSlot + 1} дискэнд "${song.title}" нэмэгдлээ!`, 'ok');
  };

  const handleRemoveSlot = (slot: number) => {
    const removed = assignments[slot];
    const next: DiscAssignments = { ...assignments };
    delete next[slot];
    onUpdateAssignments(next);
    if (removed) {
      showNotice(`"${removed.title}" жаазнаас хасагдлаа.`, 'info');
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
          sleeveBg: '#1D4ED8',
          sleeveAccent: '#60A5FA',
          sleeveText: '#FFFFFF',
          seed,
          waveform: buildWaveform(seed, 36),
        };
      })
    ).then((newSongs) => {
      if (!newSongs.length) return;
      setUploadedSongs((prev) => [...newSongs, ...prev]);
      setPreviewSong(newSongs[0]);
      setMp3Time(0);
      setMp3Duration(newSongs[0].durationSec || 0);
      setIsMp3Playing(true);
      showNotice(
        newSongs.length === 1
          ? `MP3 нэмэгдлээ: "${newSongs[0].title}"`
          : `${newSongs.length} MP3 дуу нэмэгдлээ`,
        'ok'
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
    if (previewSong?.id === songId) {
      setIsMp3Playing(false);
      setPreviewSong(null);
    }
    showNotice('MP3 файл устгагдлаа.', 'info');
  };

  const hasPreview = Boolean(previewSong);
  const previewIsSelected = previewSong ? isSongSelected(previewSong) : false;
  const previewArt = previewSong ? resolveArtwork(previewSong) : undefined;
  const previewEmbedUrl =
    previewSong && previewSong.spotifyTrackId
      ? buildTrackEmbedUrl(previewSong.spotifyTrackId)
      : null;

  return (
    <div
      className={`sw-root relative min-h-[100svh] w-full overflow-x-clip flex flex-col font-sans ${
        hasPreview ? 'pb-[290px] sm:pb-[268px]' : 'pb-12'
      }`}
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

      {/* Hidden HTML5 audio element for uploaded MP3 previews */}
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setMp3Duration(d);
        }}
        onTimeUpdate={(e) => {
          setMp3Time(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          setIsMp3Playing(false);
          setMp3Time(0);
        }}
        onError={() => {
          setIsMp3Playing(false);
        }}
      />

      {/* Drifting soft sky clouds */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="sw-cloud sw-cloud-a -top-24 -left-20 w-[340px] h-[240px] sm:w-[460px] sm:h-[300px]"
          style={{ background: 'rgba(255, 255, 255, 0.85)' }}
        />
        <div
          className="sw-cloud sw-cloud-b top-[18%] -right-28 w-[320px] h-[260px] sm:w-[440px] sm:h-[340px]"
          style={{ background: 'rgba(186, 230, 253, 0.72)' }}
        />
        <div
          className="sw-cloud sw-cloud-c bottom-[-8%] left-[12%] w-[360px] h-[260px] sm:w-[520px] sm:h-[320px]"
          style={{ background: 'rgba(147, 197, 253, 0.62)' }}
        />
        <div
          className="sw-cloud sw-cloud-a top-[56%] -left-16 w-[240px] h-[220px]"
          style={{ background: 'rgba(255, 255, 255, 0.72)' }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-[920px] mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 space-y-6">
        {/* 1) GREETING HEADER */}
        <header className="sw-glass sw-fade-up rounded-3xl px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0F2942] leading-tight truncate">
              Сайн байна уу 👋
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#3A5A78] mt-0.5 truncate">
              Өнөөдөр ямар дуу сонсох вэ?
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="inline-flex items-center gap-1 rounded-full bg-white/85 border border-white px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-[#0F2942] shadow-sm tabular-nums whitespace-nowrap"
              aria-live="polite"
            >
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
              Сонгосон: {assignedCount}/{maxDiscs}
            </span>

            <button
              type="button"
              onClick={onBack}
              aria-label="Буцах"
              className="inline-flex items-center justify-center gap-1 rounded-full bg-[#0F2942] hover:bg-[#1E3A5F] active:scale-95 text-white px-3 py-1.5 text-xs font-bold transition-all cursor-pointer shrink-0 shadow-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:hidden" />
              <span className="hidden sm:inline">Буцах</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Compact selected discs strip (only when user has assigned songs) */}
        {assignedList.length > 0 && (
          <div
            className="sw-glass sw-fade-up rounded-2xl px-3 py-2.5 flex items-center gap-2 overflow-x-auto sw-no-scrollbar"
            style={{ animationDelay: '35ms' }}
          >
            <span className="text-[11px] font-bold text-[#3A5A78] shrink-0 whitespace-nowrap pl-1">
              {selectedFrame.shortName}:
            </span>
            {assignedList.map(({ slot, song }) => (
              <div
                key={`slot-${slot}-${song.id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-white pl-1 pr-1.5 py-1 shrink-0 max-w-[165px] shadow-xs"
              >
                <span className="h-5 w-5 rounded-full overflow-hidden shrink-0">
                  <RoundVinylDisc
                    song={song}
                    artworkUrl={resolveArtwork(song)}
                    sizeClass="w-5 h-5"
                    showCenterHole={false}
                    className="!shadow-none !ring-0"
                  />
                </span>
                <span className="text-[11px] font-semibold text-[#0F2942] truncate min-w-0">
                  {slot + 1}. {song.title}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSlot(slot)}
                  aria-label={`${song.title} хасах`}
                  className="h-4 w-4 rounded-full bg-[#E2E8F0] hover:bg-[#FEE2E2] hover:text-[#B91C1C] text-[#334155] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Toast notice */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-[90] w-[min(92vw,420px)] rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xl border backdrop-blur-xl text-center transition-all ${
              notice.tone === 'warn'
                ? 'bg-[#FFF7ED]/95 border-[#FDBA74] text-[#9A3412]'
                : notice.tone === 'ok'
                  ? 'bg-[#EFF6FF]/95 border-[#93C5FD] text-[#1E3A8A]'
                  : 'bg-white/95 border-white text-[#0F2942]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* 2) SEARCH PILL + COMPACT MULTI-MP3 UPLOAD */}
        <section
          className="sw-fade-up flex items-center gap-2 min-w-0"
          style={{ animationDelay: '60ms' }}
        >
          <div className="sw-glass rounded-full flex items-center gap-2.5 px-3.5 sm:px-4 h-12 flex-1 min-w-0 focus-within:ring-2 focus-within:ring-[#38BDF8]/65 transition-shadow">
            <Search className="h-4 w-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Дуу эсвэл уран бүтээлч хайх…"
              aria-label="Дуу эсвэл уран бүтээлч хайх"
              className="w-full min-w-0 bg-transparent text-sm font-medium text-[#0F2942] placeholder:text-[#5B7A99] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Хайлт цэвэрлэх"
                className="h-6 w-6 rounded-full bg-white/80 hover:bg-white text-[#3A5A78] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => mp3InputRef.current?.click()}
            className="sw-glass hover:bg-white/80 active:scale-95 rounded-full h-12 px-3.5 sm:px-4 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold text-[#0F2942] shrink-0 whitespace-nowrap transition-all cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#2563EB] shrink-0" />
            <span>MP3</span>
          </button>
        </section>

        {/* Uploaded MP3 Section (shown when user has uploaded MP3 files) */}
        {filteredMp3s.length > 0 && (
          <section className="sw-fade-up space-y-3" style={{ animationDelay: '90ms' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942]">
                Миний MP3 ({filteredMp3s.length})
              </h2>
              <button
                type="button"
                onClick={() => mp3InputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Нэмэх
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sw-no-scrollbar">
              {filteredMp3s.map((song, idx) => {
                const selected = isSongSelected(song);
                const isActive = previewSong?.id === song.id;
                return (
                  <div
                    key={song.id}
                    className="sw-glass snap-start shrink-0 w-[156px] sm:w-[172px] rounded-3xl p-2.5 flex flex-col gap-2 transition-transform duration-300 hover:-translate-y-1 min-w-0"
                    style={{ animationDelay: `${idx * 40}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => handlePreviewTap(song)}
                      className="relative w-full aspect-square flex items-center justify-center p-1 cursor-pointer group"
                    >
                      <RoundVinylDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive && isMp3Playing}
                        selected={selected}
                        active={isActive}
                      />
                      <span className="absolute bottom-1.5 right-1.5 h-7 w-7 rounded-full bg-white/90 text-[#0F2942] shadow-md flex items-center justify-center group-hover:scale-105 transition-transform">
                        {isActive && isMp3Playing ? (
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        )}
                      </span>
                    </button>

                    <div className="min-w-0 px-0.5">
                      <p className="text-[13px] font-bold text-[#0F2942] leading-tight truncate">
                        {song.title}
                      </p>
                      <p className="text-[11px] font-medium text-[#3A5A78] truncate">
                        {formatDuration(song.durationSec)} · MP3
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 mt-auto">
                      <button
                        type="button"
                        onClick={() => handleInsertSong(song)}
                        className={`flex-1 min-w-0 h-8 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
                          selected
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'bg-white/90 hover:bg-[#0F2942] hover:text-white text-[#0F2942]'
                        }`}
                      >
                        {selected ? <Check className="h-3 w-3 shrink-0" /> : null}
                        <span className="truncate">{selected ? 'Сонгосон' : 'Сонгох'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingVinylSong(song)}
                        aria-label={`${song.title} зураг тохируулах`}
                        className="h-8 w-8 rounded-full bg-white/85 hover:bg-white text-[#0F2942] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMp3(song.id)}
                        aria-label={`${song.title} устгах`}
                        className="h-8 w-8 rounded-full bg-white/85 hover:bg-[#FEE2E2] hover:text-[#B91C1C] text-[#475569] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Empty search state */}
        {normalizedQuery && filteredTracks.length === 0 && filteredMp3s.length === 0 && (
          <div className="sw-glass sw-fade-up rounded-3xl p-8 text-center space-y-2">
            <Music2 className="h-8 w-8 text-[#38BDF8] mx-auto" />
            <p className="text-sm font-bold text-[#0F2942]">“{searchQuery}” дуу олдсонгүй</p>
            <p className="text-xs text-[#3A5A78]">Өөр нэр эсвэл уран бүтээлчээр хайгаад үзнэ үү.</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2 rounded-full bg-[#0F2942] text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Бүгдийг харах
            </button>
          </div>
        )}

        {/* 3) ALBUM CAROUSEL — Large floating round discs */}
        {carouselSongs.length > 0 && (
          <section className="sw-fade-up space-y-3" style={{ animationDelay: '100ms' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942]">
                Шилдэг цуглуулга
              </h2>
              <span className="text-[11px] font-semibold text-[#3A5A78]">Гүйлгэн сонсоорой</span>
            </div>

            <div className="flex gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory pt-2 pb-3 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sw-no-scrollbar">
              {carouselSongs.map((song, idx) => {
                const selected = isSongSelected(song);
                const isActive = previewSong?.id === song.id;
                return (
                  <button
                    key={`car-${song.id}`}
                    type="button"
                    onClick={() => handlePreviewTap(song)}
                    className="snap-start shrink-0 w-[132px] sm:w-[152px] flex flex-col items-center text-center gap-2.5 group cursor-pointer focus:outline-none min-w-0"
                  >
                    <div
                      className="sw-disc-float relative w-[124px] h-[124px] sm:w-[144px] sm:h-[144px] flex items-center justify-center transition-transform duration-300 group-hover:scale-105 group-active:scale-95"
                      style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
                    >
                      <RoundVinylDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive}
                        selected={selected}
                        active={isActive}
                      />
                      {selected && (
                        <span className="absolute top-1 right-1 z-30 h-6 w-6 rounded-full bg-[#2563EB] text-white border-2 border-white shadow-md flex items-center justify-center">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {isActive && !selected && (
                        <span className="absolute bottom-1 right-1 z-30 h-7 w-7 rounded-full bg-white/95 text-[#2563EB] shadow-md flex items-center justify-center">
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        </span>
                      )}
                    </div>
                    <div className="w-full min-w-0 px-0.5">
                      <p className="text-[13px] font-bold text-[#0F2942] leading-tight truncate">
                        {song.title}
                      </p>
                      <p className="text-[11px] font-medium text-[#3A5A78] truncate mt-0.5">
                        {song.artist}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 4) ШИНЭ ГАРГАЛТ — Horizontal compact glass cards */}
        {newReleaseSongs.length > 0 && (
          <section className="sw-fade-up space-y-3" style={{ animationDelay: '150ms' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942]">Шинэ гаргалт</h2>
              <span className="text-[11px] font-semibold text-[#3A5A78]">
                {newReleaseSongs.length} дуу
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sw-no-scrollbar">
              {newReleaseSongs.map((song, idx) => {
                const selected = isSongSelected(song);
                const isActive = previewSong?.id === song.id;
                return (
                  <article
                    key={`new-${song.id}`}
                    className="sw-glass snap-start shrink-0 w-[152px] sm:w-[166px] rounded-3xl p-2.5 flex flex-col gap-2 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(30,64,120,0.14)] min-w-0"
                    style={{ animationDelay: `${idx * 35}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => handlePreviewTap(song)}
                      className="relative w-full aspect-square p-1 flex items-center justify-center cursor-pointer group"
                    >
                      <RoundVinylDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        spinning={isActive}
                        selected={selected}
                        active={isActive}
                      />
                      <span className="absolute bottom-1.5 right-1.5 h-7 w-7 rounded-full bg-white/92 text-[#0F2942] shadow-md flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Play className="h-3 w-3 fill-current ml-0.5" />
                      </span>
                    </button>

                    <div className="min-w-0 px-0.5">
                      <p className="text-[13px] font-bold text-[#0F2942] leading-tight truncate">
                        {song.title}
                      </p>
                      <p className="text-[11px] font-medium text-[#3A5A78] truncate mt-0.5">
                        {song.artist}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleInsertSong(song)}
                      className={`mt-auto w-full h-8 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
                        selected
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'bg-white/90 hover:bg-[#0F2942] hover:text-white text-[#0F2942]'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 shrink-0" />}
                      <span className="truncate">{selected ? 'Сонгосон' : 'Сонгох'}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 5) ОДОО ЭРЭЛТТЭЙ — Wide glass rows */}
        {trendingSongs.length > 0 && (
          <section className="sw-fade-up space-y-3" style={{ animationDelay: '200ms' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942]">Одоо эрэлттэй</h2>
              <span className="text-[11px] font-semibold text-[#3A5A78]">Шилдэг эгнээ</span>
            </div>

            <div className="space-y-2.5">
              {trendingSongs.map((song, idx) => {
                const selected = isSongSelected(song);
                const isActive = previewSong?.id === song.id;
                return (
                  <div
                    key={`trend-${song.id}`}
                    className={`sw-glass rounded-3xl px-3 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2.5 sm:gap-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/70 min-w-0 ${
                      isActive ? 'ring-2 ring-[#38BDF8]/70 bg-white/72' : ''
                    }`}
                  >
                    <span className="w-5 text-center text-xs sm:text-sm font-extrabold text-[#2563EB] tabular-nums shrink-0">
                      {idx + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => handlePreviewTap(song)}
                      className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0 text-left cursor-pointer group"
                    >
                      <RoundVinylDisc
                        song={song}
                        artworkUrl={resolveArtwork(song)}
                        sizeClass="w-11 h-11 sm:w-12 sm:h-12"
                        spinning={isActive}
                        selected={selected}
                        active={isActive}
                      />

                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] sm:text-sm font-bold text-[#0F2942] leading-tight truncate">
                          {song.title}
                        </p>
                        <p className="text-[11px] sm:text-xs font-medium text-[#3A5A78] truncate mt-0.5">
                          {song.artist}
                        </p>
                      </div>

                      <span className="h-8 w-8 rounded-full bg-white/85 text-[#0F2942] flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-[#0F2942] group-hover:text-white transition-all">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleInsertSong(song)}
                      className={`h-8 px-3 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                        selected
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'bg-[#0F2942] hover:bg-[#1E40AF] text-white shadow-xs'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 shrink-0" />}
                      <span>{selected ? 'Сонгосон' : 'Сонгох'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 6) ДИСКЭЭ СОНГО — Clean grid of ALL 27 songs (live filtered) */}
        {filteredTracks.length > 0 && (
          <section className="sw-fade-up space-y-3" style={{ animationDelay: '240ms' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942]">Дискээ сонго</h2>
              <span className="text-[11px] font-semibold text-[#3A5A78] tabular-nums">
                {filteredTracks.length} диск
              </span>
            </div>

            <div className="sw-glass rounded-3xl p-3 sm:p-5">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-2.5 gap-y-4 sm:gap-x-3.5 sm:gap-y-5">
                {filteredTracks.map((song) => {
                  const selected = isSongSelected(song);
                  const isActive = previewSong?.id === song.id;
                  return (
                    <div
                      key={`grid-${song.id}`}
                      className="flex flex-col items-center text-center gap-1.5 min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => handlePreviewTap(song)}
                        className="relative w-full aspect-square p-0.5 flex items-center justify-center group cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
                      >
                        <RoundVinylDisc
                          song={song}
                          artworkUrl={resolveArtwork(song)}
                          spinning={isActive}
                          selected={selected}
                          active={isActive}
                        />
                        {selected && (
                          <span className="absolute top-0.5 right-0.5 z-30 h-5 w-5 rounded-full bg-[#2563EB] text-white border-2 border-white shadow flex items-center justify-center">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>

                      <div className="w-full min-w-0 px-0.5">
                        <p className="text-[11px] sm:text-xs font-bold text-[#0F2942] leading-tight truncate">
                          {song.title}
                        </p>
                        <p className="text-[10px] sm:text-[11px] font-medium text-[#3A5A78] truncate">
                          {song.artist}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleInsertSong(song)}
                        className={`w-full h-7 rounded-full text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
                          selected
                            ? 'bg-[#2563EB] text-white shadow-xs'
                            : 'bg-white/90 hover:bg-[#0F2942] hover:text-white text-[#0F2942] border border-white'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5 shrink-0" />}
                        <span className="truncate">{selected ? 'Авсан' : 'Сонгох'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* 7) STICKY BOTTOM CLEAN PLAYER CARD (only shown after tapping a disc) */}
      {previewSong && (
        <div className="fixed inset-x-0 bottom-0 z-50 px-2.5 pb-2.5 sm:px-5 sm:pb-4 pointer-events-none">
          <div className="sw-glass-strong pointer-events-auto max-w-[680px] mx-auto rounded-3xl p-3 sm:p-4 space-y-2.5 sw-fade-up">
            {/* Header row: spinning disc + song title/artist + Select + Close */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <RoundVinylDisc
                song={previewSong}
                artworkUrl={previewArt}
                sizeClass="w-11 h-11 sm:w-12 sm:h-12"
                spinning={previewSong.source !== 'mp3' || isMp3Playing}
                selected={previewIsSelected}
                active
              />

              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-[#0F2942] leading-tight truncate">
                  {previewSong.title}
                </p>
                <p className="text-xs font-medium text-[#3A5A78] truncate">
                  {previewSong.artist}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleInsertSong(previewSong)}
                className={`h-9 px-3.5 sm:px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap shadow-md transition-all active:scale-95 cursor-pointer ${
                  previewIsSelected
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#0F2942] hover:bg-[#1E40AF] text-white'
                }`}
              >
                {previewIsSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span>{previewIsSelected ? 'Сонгосон' : 'Сонгох'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMp3Playing(false);
                  setPreviewSong(null);
                }}
                aria-label="Тоглуулагч хаах"
                className="h-9 w-9 rounded-full bg-white/80 hover:bg-white text-[#0F2942] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Preview player body: embed iframe OR HTML5 MP3 controls */}
            {previewEmbedUrl ? (
              <div className="w-full overflow-hidden rounded-2xl bg-[#0F172A]/90 shadow-inner">
                <iframe
                  key={previewEmbedUrl}
                  title={`${previewSong.title} — урьдчилан сонсох`}
                  src={previewEmbedUrl}
                  width="100%"
                  height="152"
                  loading="lazy"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  className="block w-full border-0 rounded-2xl"
                />
              </div>
            ) : previewSong.source === 'mp3' ? (
              <div className="rounded-2xl bg-white/75 border border-white px-3.5 py-2.5 flex items-center gap-3">
                <button
                  type="button"
                  disabled={!previewSong.audioUrl}
                  onClick={() => setIsMp3Playing((p) => !p)}
                  aria-label={isMp3Playing ? 'Зогсоох' : 'Тоглуулах'}
                  className="h-9 w-9 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {isMp3Playing ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-[#CBD5E1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB] transition-all"
                      style={{
                        width: `${mp3Duration > 0 ? Math.min(100, (mp3Time / mp3Duration) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#3A5A78] tabular-nums">
                    <span>{formatDuration(mp3Time)}</span>
                    <span>
                      {previewSong.audioUrl
                        ? formatDuration(mp3Duration || previewSong.durationSec)
                        : 'Дахин MP3 оруулна уу'}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Optional Vinyl Center Label Editor for uploaded MP3 discs */}
      {editingVinylSong && (
        <VinylLabelEditorModal
          song={editingVinylSong}
          isPlaying={previewSong?.id === editingVinylSong.id && isMp3Playing}
          onTogglePlay={() => {
            if (previewSong?.id !== editingVinylSong.id) {
              setPreviewSong(editingVinylSong);
              setIsMp3Playing(true);
            } else {
              setIsMp3Playing((p) => !p);
            }
          }}
          onClose={() => setEditingVinylSong(null)}
          onAddToFrame={(song, label) => {
            handleInsertSong(song, label);
            setEditingVinylSong(null);
          }}
        />
      )}
    </div>
  );
}
