import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCachedTrackArtwork,
  MONGOLIAN_TRACKS,
  useTrackArtworks,
} from '../data/mongolianTracks';
import type { Song } from '../types';
import { ambientVinylPlayer } from '../utils/ambientAudio';
import { loadYouTubeIframeApi, YouTubePlayerInstance } from '../utils/youtubeIframeApi';

interface GlobalPlayerContextValue {
  queue: readonly Song[];
  activeIndex: number;
  currentSong: Song;
  currentArtworkUrl: string | undefined;
  artworkMap: Record<string, string>;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackNotice: string | null;
  hasInteracted: boolean;
  selectTrackIndex: (index: number, shouldPlay?: boolean) => void;
  playSong: (song: Song) => void;
  togglePlayPause: () => void;
  prevTrack: () => void;
  nextTrack: () => void;
  seekToMs: (ms: number) => void;
  resolveArtwork: (song: Song, size?: 'small' | 'large') => string | undefined;
}

interface PlayerProgressContextValue {
  positionMs: number;
  durationMs: number;
}

const YT_PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

const MAX_CONSECUTIVE_SKIPS = 5;

function getYouTubeCandidates(song: Song | null | undefined): string[] {
  if (!song || song.source === 'mp3') return [];
  const seen = new Set<string>();
  const list: string[] = [];
  const raw = [song.youtubeId, ...(song.youtubeFallbackIds || [])];
  for (const id of raw) {
    if (typeof id === 'string') {
      const trimmed = id.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        list.push(trimmed);
      }
    }
  }
  return list;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextValue | null>(null);
const PlayerProgressContext = createContext<PlayerProgressContextValue | null>(null);

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const queue = MONGOLIAN_TRACKS;
  const artworkMap = useTrackArtworks(queue);

  const [activeIndex, setActiveIndex] = useState(0);
  const [overrideMp3Song, setOverrideMp3Song] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState((queue[0]?.durationSec || 180) * 1000);
  const [hasInteracted, setHasInteracted] = useState(false);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const lastAudioTickRef = useRef(0);

  const initialCandidates = getYouTubeCandidates(queue[0]);
  const candidateListRef = useRef<string[]>(initialCandidates);
  const candidateIdxRef = useRef(0);
  const loadedVideoIdRef = useRef<string | null>(initialCandidates[0] || null);
  const pendingVideoIdRef = useRef<string | null>(initialCandidates[0] || null);
  const wantsPlayRef = useRef(false);
  const consecutiveSkipsRef = useRef(0);

  const isPlayingRef = useRef(false);
  const activeIndexRef = useRef(0);
  const overrideMp3Ref = useRef<Song | null>(null);
  const hasInteractedRef = useRef(false);
  const currentCatalogSongRef = useRef<Song>(queue[0]);
  const selectTrackIndexRef = useRef<(index: number, shouldPlay?: boolean) => void>(() => {});

  const currentSong = overrideMp3Song || queue[activeIndex] || queue[0];

  const showNotice = useCallback((msg: string) => {
    setPlaybackNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setPlaybackNotice(null);
      noticeTimerRef.current = null;
    }, 3600);
  }, []);

  const resolveArtwork = useCallback(
    (song: Song, size: 'small' | 'large' = 'small'): string | undefined => {
      if (song.customLabelUrl) return song.customLabelUrl;
      if (song.source === 'mp3') return song.artworkUrl || undefined;
      if (size === 'large' && song.artworkUrlLarge) return song.artworkUrlLarge;
      if (song.artworkUrl) return song.artworkUrl;
      if (song.spotifyTrackId) {
        return artworkMap[song.spotifyTrackId] || getCachedTrackArtwork(song.spotifyTrackId);
      }
      return undefined;
    },
    [artworkMap]
  );

  const currentArtworkUrl = resolveArtwork(currentSong, 'large');

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    if (queue[activeIndex]) {
      currentCatalogSongRef.current = queue[activeIndex];
    }
  }, [activeIndex, queue]);

  useEffect(() => {
    overrideMp3Ref.current = overrideMp3Song;
  }, [overrideMp3Song]);

  useEffect(() => {
    hasInteractedRef.current = hasInteracted;
  }, [hasInteracted]);

  const stopMp3 = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.pause();
    } catch {
      // Ignore
    }
  }, []);

  const pauseYouTube = useCallback(() => {
    const player = playerRef.current;
    if (!player || !playerReadyRef.current) return;
    try {
      player.pauseVideo();
    } catch {
      // Ignore
    }
  }, []);

  const invokeYouTube = useCallback((videoId: string | null, shouldPlay: boolean, restart = false) => {
    pendingVideoIdRef.current = videoId;
    wantsPlayRef.current = shouldPlay;

    const player = playerRef.current;
    if (!player || !playerReadyRef.current || !videoId) return false;

    try {
      if (shouldPlay) {
        try {
          if (player.isMuted?.()) {
            player.unMute?.();
          }
        } catch {
          // Ignore mute helper errors
        }
      }

      if (loadedVideoIdRef.current !== videoId || restart) {
        loadedVideoIdRef.current = videoId;
        if (shouldPlay) {
          player.loadVideoById(videoId, 0);
        } else {
          player.cueVideoById(videoId, 0);
        }
      } else if (shouldPlay) {
        player.playVideo();
      } else {
        player.pauseVideo();
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const tryNextCandidateOrSkip = useCallback(() => {
    if (overrideMp3Ref.current) return;

    const candidates = candidateListRef.current;
    const nextCandidateIdx = candidateIdxRef.current + 1;
    if (nextCandidateIdx < candidates.length) {
      candidateIdxRef.current = nextCandidateIdx;
      const fallbackId = candidates[nextCandidateIdx];
      setIsBuffering(wantsPlayRef.current);
      invokeYouTube(fallbackId, wantsPlayRef.current, true);
      return;
    }

    // All YouTube candidates for this track failed
    const failedTitle = currentCatalogSongRef.current?.title || 'Энэ дуу';
    setIsPlaying(false);
    setIsBuffering(false);

    if (wantsPlayRef.current && consecutiveSkipsRef.current < MAX_CONSECUTIVE_SKIPS) {
      consecutiveSkipsRef.current += 1;
      showNotice(`«${failedTitle}» тоглох боломжгүй — дараагийн дуу руу шилжлээ`);
      window.setTimeout(() => {
        if (!overrideMp3Ref.current && wantsPlayRef.current) {
          selectTrackIndexRef.current(activeIndexRef.current + 1, true);
        }
      }, 150);
    } else {
      wantsPlayRef.current = false;
      showNotice(`«${failedTitle}» одоогоор тоглох боломжгүй байна.`);
    }
  }, [invokeYouTube, showNotice]);

  // Mount single persistent YouTube IFrame API player once for the entire app
  useEffect(() => {
    ambientVinylPlayer.pause();
    const hostEl = hostRef.current;
    if (!hostEl) return;

    let cancelled = false;
    const initialVideoId = pendingVideoIdRef.current || undefined;

    loadYouTubeIframeApi(10000)
      .then((api) => {
        if (cancelled || !hostRef.current) return;

        hostRef.current.innerHTML = '';
        const inner = document.createElement('div');
        inner.className = 'w-[200px] h-[113px]';
        hostRef.current.appendChild(inner);

        const player = new api.Player(inner, {
          width: 200,
          height: 113,
          videoId: initialVideoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) {
                try {
                  event.target.destroy?.();
                } catch {
                  // Ignore
                }
                return;
              }
              playerRef.current = event.target;
              playerReadyRef.current = true;

              const iframe = hostRef.current?.querySelector('iframe');
              if (iframe) {
                iframe.setAttribute(
                  'allow',
                  'autoplay; encrypted-media; picture-in-picture'
                );
                iframe.setAttribute('title', 'YouTube audio player');
              }

              // If user already tapped play or selected a track before API finished loading, start immediately
              const desiredId = pendingVideoIdRef.current;
              if (desiredId && !overrideMp3Ref.current) {
                if (wantsPlayRef.current) {
                  try {
                    if (event.target.isMuted?.()) event.target.unMute?.();
                  } catch {
                    // Ignore
                  }
                  loadedVideoIdRef.current = desiredId;
                  event.target.loadVideoById(desiredId, 0);
                } else if (desiredId !== initialVideoId) {
                  loadedVideoIdRef.current = desiredId;
                  event.target.cueVideoById(desiredId, 0);
                }
              }
            },
            onStateChange: (event) => {
              if (cancelled || overrideMp3Ref.current) return;
              const state = event.data;

              if (state === YT_PLAYER_STATE.PLAYING) {
                setIsPlaying(true);
                setIsBuffering(false);
                consecutiveSkipsRef.current = 0;
                try {
                  if (hasInteractedRef.current && event.target.isMuted?.()) {
                    event.target.unMute?.();
                  }
                  const dur = event.target.getDuration();
                  if (Number.isFinite(dur) && dur > 0) {
                    setDurationMs(dur * 1000);
                  }
                } catch {
                  // Ignore
                }
              } else if (state === YT_PLAYER_STATE.PAUSED) {
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === YT_PLAYER_STATE.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT_PLAYER_STATE.ENDED) {
                setIsPlaying(false);
                setIsBuffering(false);
                setPositionMs(0);
                consecutiveSkipsRef.current = 0;
                // Auto-advance seamlessly to the next track in the catalog
                selectTrackIndexRef.current(activeIndexRef.current + 1, true);
              } else if (state === YT_PLAYER_STATE.CUED) {
                setIsBuffering(false);
              }
            },
            onError: () => {
              if (cancelled || overrideMp3Ref.current) return;
              tryNextCandidateOrSkip();
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          showNotice('YouTube тоглуулагч ачаалж чадсангүй.');
        }
      });

    return () => {
      cancelled = true;
      playerReadyRef.current = false;
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore
      }
      playerRef.current = null;
      if (hostEl) {
        hostEl.innerHTML = '';
      }
    };
  }, [showNotice, tryNextCandidateOrSkip]);

  useEffect(() => {
    return () => {
      stopMp3();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, [stopMp3]);

  // Poll real currentTime & duration from YouTube IFrame API at ~2.5Hz while playing & visible
  useEffect(() => {
    if (!isPlaying || overrideMp3Song) return;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const player = playerRef.current;
      if (!player || !playerReadyRef.current) return;
      try {
        const cur = player.getCurrentTime();
        const dur = player.getDuration();
        if (Number.isFinite(cur) && cur >= 0) {
          const nextPos = cur * 1000;
          setPositionMs((prev) => (Math.abs(prev - nextPos) >= 120 ? nextPos : prev));
        }
        if (Number.isFinite(dur) && dur > 0) {
          const nextDur = dur * 1000;
          setDurationMs((prev) => (Math.abs(prev - nextDur) >= 250 ? nextDur : prev));
        }
      } catch {
        // Ignore transient player polling errors
      }
    }, 400);

    return () => window.clearInterval(timer);
  }, [isPlaying, overrideMp3Song]);

  // One-time global first-interaction listener: starts the hero song unmuted on the first user gesture anywhere
  useEffect(() => {
    let detached = false;
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'click',
      'keydown',
    ];

    const detach = () => {
      if (detached) return;
      detached = true;
      events.forEach((evt) => window.removeEventListener(evt, onFirstInteraction, true));
    };

    const onFirstInteraction = (e: Event) => {
      const target = e.target;
      // Avoid fighting explicit player/carousel controls on the first click
      if (
        target instanceof Element &&
        target.closest('[data-player-control], [data-carousel-card], iframe')
      ) {
        setHasInteracted(true);
        detach();
        return;
      }

      setHasInteracted(true);
      detach();

      if (isPlayingRef.current || overrideMp3Ref.current) return;
      const vid = pendingVideoIdRef.current;
      if (vid) {
        setIsBuffering(true);
        invokeYouTube(vid, true, false);
      }
    };

    events.forEach((evt) =>
      window.addEventListener(evt, onFirstInteraction, { capture: true, passive: true })
    );

    return detach;
  }, [invokeYouTube]);

  // Sync single shared native <audio> element when playing an uploaded MP3
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!overrideMp3Song?.audioUrl) {
      audio.pause();
      audio.removeAttribute('src');
      return;
    }

    audio.src = overrideMp3Song.audioUrl;
    audio.currentTime = 0;
    setPositionMs(0);
    setDurationMs((overrideMp3Song.durationSec || 180) * 1000);
    setIsBuffering(true);
    void audio
      .play()
      .then(() => setIsBuffering(false))
      .catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
  }, [overrideMp3Song]);

  const selectTrackIndex = useCallback(
    (index: number, shouldPlay?: boolean) => {
      const wrapped = ((index % queue.length) + queue.length) % queue.length;
      const track = queue[wrapped];
      const candidates = getYouTubeCandidates(track);
      const primaryId = candidates[0] || null;
      const targetPlay =
        typeof shouldPlay === 'boolean' ? shouldPlay : isPlayingRef.current;

      stopMp3();
      setOverrideMp3Song(null);
      setHasInteracted(true);
      setActiveIndex(wrapped);
      currentCatalogSongRef.current = track;
      setPositionMs(0);
      setDurationMs((track?.durationSec || 180) * 1000);
      setIsPlaying(false);
      setIsBuffering(targetPlay && Boolean(primaryId));
      candidateListRef.current = candidates;
      candidateIdxRef.current = 0;

      if (!primaryId) {
        wantsPlayRef.current = false;
        showNotice(`«${track.title}» дууны YouTube холбоос олдсонгүй.`);
        return;
      }

      invokeYouTube(primaryId, targetPlay, true);
    },
    [queue, invokeYouTube, showNotice, stopMp3]
  );

  useEffect(() => {
    selectTrackIndexRef.current = selectTrackIndex;
  }, [selectTrackIndex]);

  const playSong = useCallback(
    (song: Song) => {
      ambientVinylPlayer.pause();
      setHasInteracted(true);
      consecutiveSkipsRef.current = 0;

      if (song.source === 'mp3') {
        wantsPlayRef.current = false;
        setIsBuffering(false);
        pauseYouTube();
        setOverrideMp3Song(song);
        setPositionMs(0);
        setDurationMs((song.durationSec || 180) * 1000);
        setIsPlaying(false);
        return;
      }

      const idx = queue.findIndex(
        (t) =>
          t.id === song.id ||
          Boolean(t.spotifyTrackId && song.spotifyTrackId && t.spotifyTrackId === song.spotifyTrackId)
      );
      if (idx !== -1) {
        selectTrackIndex(idx, true);
        return;
      }

      // Direct YouTube playback if song isn't in main queue
      const candidates = getYouTubeCandidates(song);
      const primaryId = candidates[0] || null;
      stopMp3();
      setOverrideMp3Song(null);
      currentCatalogSongRef.current = song;
      candidateListRef.current = candidates;
      candidateIdxRef.current = 0;
      setPositionMs(0);
      setDurationMs((song.durationSec || 180) * 1000);
      setIsPlaying(false);

      if (!primaryId) {
        wantsPlayRef.current = false;
        setIsBuffering(false);
        showNotice(`«${song.title}» дууны YouTube холбоос олдсонгүй.`);
        return;
      }

      setIsBuffering(true);
      invokeYouTube(primaryId, true, true);
    },
    [queue, selectTrackIndex, invokeYouTube, pauseYouTube, showNotice, stopMp3]
  );

  const togglePlayPause = useCallback(() => {
    setHasInteracted(true);
    consecutiveSkipsRef.current = 0;

    if (overrideMp3Ref.current) {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        void audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
      return;
    }

    const nextPlay = !isPlayingRef.current;
    wantsPlayRef.current = nextPlay;

    const vid = pendingVideoIdRef.current || candidateListRef.current[0] || null;
    if (!vid) {
      showNotice('Энэ дууны YouTube холбоос олдсонгүй.');
      return;
    }

    if (nextPlay) {
      setIsBuffering(true);
      const ok = invokeYouTube(vid, true, false);
      if (!ok && !playerReadyRef.current) {
        // Player is still initializing; onReady will pick up wantsPlayRef + pendingVideoIdRef
        return;
      }
    } else {
      setIsBuffering(false);
      pauseYouTube();
    }
  }, [invokeYouTube, pauseYouTube, showNotice]);

  const prevTrack = useCallback(() => {
    consecutiveSkipsRef.current = 0;
    const keepPlaying = isPlayingRef.current || wantsPlayRef.current;
    selectTrackIndex(activeIndexRef.current - 1, keepPlaying);
  }, [selectTrackIndex]);

  const nextTrack = useCallback(() => {
    consecutiveSkipsRef.current = 0;
    const keepPlaying = isPlayingRef.current || wantsPlayRef.current;
    selectTrackIndex(activeIndexRef.current + 1, keepPlaying);
  }, [selectTrackIndex]);

  const seekToMs = useCallback((ms: number) => {
    const clampedMs = Math.max(0, ms);
    setPositionMs(clampedMs);

    if (overrideMp3Ref.current) {
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(audio.duration, clampedMs / 1000);
      }
      return;
    }

    const player = playerRef.current;
    if (player && playerReadyRef.current) {
      try {
        player.seekTo(clampedMs / 1000, true);
      } catch {
        // Ignore if player isn't ready to seek yet
      }
    }
  }, []);

  const value = useMemo<GlobalPlayerContextValue>(
    () => ({
      queue,
      activeIndex,
      currentSong,
      currentArtworkUrl,
      artworkMap,
      isPlaying,
      isBuffering,
      playbackNotice,
      hasInteracted,
      selectTrackIndex,
      playSong,
      togglePlayPause,
      prevTrack,
      nextTrack,
      seekToMs,
      resolveArtwork,
    }),
    [
      queue,
      activeIndex,
      currentSong,
      currentArtworkUrl,
      artworkMap,
      isPlaying,
      isBuffering,
      playbackNotice,
      hasInteracted,
      selectTrackIndex,
      playSong,
      togglePlayPause,
      prevTrack,
      nextTrack,
      seekToMs,
      resolveArtwork,
    ]
  );

  const progressValue = useMemo<PlayerProgressContextValue>(
    () => ({ positionMs, durationMs }),
    [positionMs, durationMs]
  );

  return (
    <GlobalPlayerContext.Provider value={value}>
      <PlayerProgressContext.Provider value={progressValue}>
        {children}
      </PlayerProgressContext.Provider>

      {/* Brief non-blocking notice if a YouTube video fails after all fallbacks */}
      {playbackNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[94px] left-1/2 -translate-x-1/2 z-50 max-w-[min(calc(100%-2rem),420px)] rounded-full bg-[#141413]/95 text-[#F2EFE9] px-4 py-2 text-xs font-medium shadow-md pointer-events-none text-center"
        >
          {playbackNotice}
        </div>
      )}

      {/* Single shared native audio element for uploaded MP3 tracks */}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => {
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => {
          setIsPlaying(false);
          setIsBuffering(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setIsBuffering(false);
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onTimeUpdate={(e) => {
          const now = performance.now();
          if (now - lastAudioTickRef.current < 350) return;
          lastAudioTickRef.current = now;
          setPositionMs(e.currentTarget.currentTime * 1000);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDurationMs(e.currentTarget.duration * 1000);
          }
        }}
        className="hidden"
      />

      {/* Single persistent YouTube IFrame API player rendered at a playable non-0x0 size */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 right-0 w-[200px] h-[113px] opacity-[0.004] pointer-events-none -z-10 overflow-hidden"
      >
        <div ref={hostRef} className="w-[200px] h-[113px]" />
      </div>
    </GlobalPlayerContext.Provider>
  );
}

export function useGlobalPlayer(): GlobalPlayerContextValue {
  const ctx = useContext(GlobalPlayerContext);
  if (!ctx) {
    throw new Error('useGlobalPlayer must be used inside GlobalPlayerProvider');
  }
  return ctx;
}

export function usePlayerProgress(): PlayerProgressContextValue {
  const ctx = useContext(PlayerProgressContext);
  if (!ctx) {
    throw new Error('usePlayerProgress must be used inside GlobalPlayerProvider');
  }
  return ctx;
}
