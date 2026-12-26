import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildTrackEmbedUrl,
  getCachedTrackArtwork,
  MONGOLIAN_TRACKS,
  useTrackArtworks,
} from '../data/mongolianTracks';
import type { Song } from '../types';
import { ambientVinylPlayer } from '../utils/ambientAudio';
import { loadSpotifyIframeApi, SpotifyEmbedController } from '../utils/spotifyIframeApi';

interface GlobalPlayerContextValue {
  queue: readonly Song[];
  activeIndex: number;
  currentSong: Song;
  currentArtworkUrl: string | undefined;
  artworkMap: Record<string, string>;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  hasInteracted: boolean;
  embedMode: 'controller' | 'iframe';
  selectTrackIndex: (index: number, shouldPlay?: boolean) => void;
  playSong: (song: Song) => void;
  togglePlayPause: () => void;
  prevTrack: () => void;
  nextTrack: () => void;
  seekToMs: (ms: number) => void;
  resolveArtwork: (song: Song, size?: 'small' | 'large') => string | undefined;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextValue | null>(null);

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const queue = MONGOLIAN_TRACKS;
  const artworkMap = useTrackArtworks(queue);

  const [activeIndex, setActiveIndex] = useState(0);
  const [overrideMp3Song, setOverrideMp3Song] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState((queue[0]?.durationSec || 180) * 1000);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [embedMode, setEmbedMode] = useState<'controller' | 'iframe'>('controller');
  const [fallbackKey, setFallbackKey] = useState(0);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SpotifyEmbedController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const mountedUriRef = useRef<string | null>(null);
  const pendingUriRef = useRef<string | null>(
    queue[0]?.spotifyTrackId ? `spotify:track:${queue[0].spotifyTrackId}` : null
  );
  const wantsAutoplayRef = useRef(true);
  const isPlayingRef = useRef(false);
  const activeIndexRef = useRef(0);
  const overrideMp3Ref = useRef<Song | null>(null);
  const embedModeRef = useRef<'controller' | 'iframe'>('controller');
  const hasInteractedRef = useRef(false);

  const currentSong = overrideMp3Song || queue[activeIndex] || queue[0];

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
  }, [activeIndex]);

  useEffect(() => {
    overrideMp3Ref.current = overrideMp3Song;
  }, [overrideMp3Song]);

  useEffect(() => {
    embedModeRef.current = embedMode;
  }, [embedMode]);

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

  const destroyController = useCallback(() => {
    try {
      controllerRef.current?.destroy?.();
    } catch {
      // Ignore
    }
    controllerRef.current = null;
    mountedUriRef.current = null;
    if (hostRef.current) {
      hostRef.current.innerHTML = '';
    }
  }, []);

  const invokeController = useCallback((uri: string | null, shouldPlay: boolean) => {
    const controller = controllerRef.current;
    const hostEl = hostRef.current;
    if (!controller || !hostEl || !hostEl.querySelector('iframe')) return false;
    try {
      if (uri && mountedUriRef.current !== uri) {
        mountedUriRef.current = uri;
        controller.loadUri(uri);
      }
      if (shouldPlay) {
        controller.play();
      } else {
        controller.pause();
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  // Mount single persistent official Spotify iFrame API controller once for the entire app
  useEffect(() => {
    ambientVinylPlayer.pause();
    if (embedMode !== 'controller') return;
    const hostEl = hostRef.current;
    if (!hostEl) return;

    const initialUri = pendingUriRef.current;
    if (!initialUri) {
      setEmbedMode('iframe');
      return;
    }

    let cancelled = false;
    let settled = false;

    const switchToFallback = () => {
      if (cancelled || settled) return;
      destroyController();
      setEmbedMode('iframe');
    };

    const fallbackTimer = window.setTimeout(switchToFallback, 5000);

    loadSpotifyIframeApi(5000)
      .then((api) => {
        if (cancelled) return;
        const liveHost = hostRef.current;
        if (!liveHost) return;

        destroyController();
        const inner = document.createElement('div');
        inner.className = 'w-[300px] h-[80px]';
        liveHost.appendChild(inner);

        const targetUri = pendingUriRef.current || initialUri;
        try {
          api.createController(
            inner,
            {
              uri: targetUri,
              width: 300,
              height: 80,
            },
            (controller) => {
              window.clearTimeout(fallbackTimer);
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
              controllerRef.current = controller;
              mountedUriRef.current = targetUri;

              const iframe = liveHost.querySelector('iframe');
              if (iframe) {
                iframe.setAttribute(
                  'allow',
                  'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'
                );
                iframe.setAttribute('title', 'Spotify player');
              }

              // Honest playback state driven strictly by real Spotify playback_update events
              controller.addListener(
                'playback_update',
                (event: {
                  data?: { isPaused?: boolean; position?: number; duration?: number };
                }) => {
                  if (cancelled || overrideMp3Ref.current) return;
                  const data = event?.data;
                  if (!data) return;
                  if (typeof data.isPaused === 'boolean') {
                    setIsPlaying(!data.isPaused);
                  }
                  if (typeof data.position === 'number' && Number.isFinite(data.position)) {
                    setPositionMs(Math.max(0, data.position));
                  }
                  if (
                    typeof data.duration === 'number' &&
                    Number.isFinite(data.duration) &&
                    data.duration > 0
                  ) {
                    setDurationMs(data.duration);
                  }
                }
              );

              controller.addListener('ready', () => {
                if (cancelled || overrideMp3Ref.current || !wantsAutoplayRef.current) return;
                try {
                  const desired = pendingUriRef.current;
                  if (desired && desired !== mountedUriRef.current) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Browser may still block until user gesture
                }
              });

              // Attempt immediate autoplay on entry (honest state stays false if browser blocks it)
              if (wantsAutoplayRef.current && !overrideMp3Ref.current) {
                try {
                  const desired = pendingUriRef.current;
                  if (desired && desired !== targetUri) {
                    mountedUriRef.current = desired;
                    controller.loadUri(desired);
                  }
                  controller.play();
                } catch {
                  // Browser may still block until user gesture
                }
              }
            }
          );
        } catch {
          window.clearTimeout(fallbackTimer);
          switchToFallback();
        }
      })
      .catch(() => {
        window.clearTimeout(fallbackTimer);
        switchToFallback();
      });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [embedMode, destroyController]);

  useEffect(() => {
    return () => {
      stopMp3();
      destroyController();
    };
  }, [destroyController, stopMp3]);

  // One-time global first-interaction listeners (pointerdown / touchstart / click / keydown)
  // If browser blocked autoplay on entry, the first user interaction anywhere starts the hero song.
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
      // Avoid fighting explicit play/pause/track controls on the very first click
      if (
        target instanceof Element &&
        target.closest('[data-player-control], [data-carousel-card], iframe')
      ) {
        setHasInteracted(true);
        detach();
        return;
      }

      setHasInteracted(true);
      wantsAutoplayRef.current = true;
      detach();

      if (isPlayingRef.current || overrideMp3Ref.current) return;

      if (embedModeRef.current === 'controller') {
        invokeController(pendingUriRef.current, true);
      } else {
        setFallbackKey((k) => k + 1);
      }
    };

    events.forEach((evt) =>
      window.addEventListener(evt, onFirstInteraction, { capture: true, passive: true })
    );

    return detach;
  }, [invokeController]);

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
    void audio.play().catch(() => {
      setIsPlaying(false);
    });
  }, [overrideMp3Song]);

  const selectTrackIndex = useCallback(
    (index: number, shouldPlay?: boolean) => {
      const wrapped = ((index % queue.length) + queue.length) % queue.length;
      const track = queue[wrapped];
      const uri = track?.spotifyTrackId ? `spotify:track:${track.spotifyTrackId}` : null;
      const targetPlay =
        typeof shouldPlay === 'boolean' ? shouldPlay : isPlayingRef.current || !hasInteractedRef.current;

      stopMp3();
      setOverrideMp3Song(null);
      setHasInteracted(true);
      setActiveIndex(wrapped);
      setPositionMs(0);
      setDurationMs((track?.durationSec || 180) * 1000);
      // Honest state: clear playing indicator until Spotify confirms playback_update for the new track
      setIsPlaying(false);
      wantsAutoplayRef.current = targetPlay;
      pendingUriRef.current = uri;

      if (embedModeRef.current === 'controller') {
        invokeController(uri, targetPlay);
      } else if (targetPlay) {
        setFallbackKey((k) => k + 1);
      }
    },
    [queue, invokeController, stopMp3]
  );

  const playSong = useCallback(
    (song: Song) => {
      ambientVinylPlayer.pause();
      setHasInteracted(true);

      if (song.source === 'mp3') {
        wantsAutoplayRef.current = false;
        try {
          controllerRef.current?.pause();
        } catch {
          // Ignore
        }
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

      // Direct Spotify track fallback if ever not in queue
      const uri = song.spotifyTrackId ? `spotify:track:${song.spotifyTrackId}` : null;
      stopMp3();
      setOverrideMp3Song(null);
      wantsAutoplayRef.current = true;
      pendingUriRef.current = uri;
      setPositionMs(0);
      setDurationMs((song.durationSec || 180) * 1000);
      setIsPlaying(false);
      if (embedModeRef.current === 'controller') {
        invokeController(uri, true);
      } else {
        setFallbackKey((k) => k + 1);
      }
    },
    [queue, selectTrackIndex, invokeController, stopMp3]
  );

  const togglePlayPause = useCallback(() => {
    setHasInteracted(true);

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
    wantsAutoplayRef.current = nextPlay;

    if (embedModeRef.current === 'controller') {
      const ok = invokeController(pendingUriRef.current, nextPlay);
      if (!ok) {
        setEmbedMode('iframe');
        if (nextPlay) setFallbackKey((k) => k + 1);
      }
    } else if (nextPlay) {
      setFallbackKey((k) => k + 1);
    }
  }, [invokeController]);

  const prevTrack = useCallback(() => {
    const keepPlaying = isPlayingRef.current;
    selectTrackIndex(activeIndexRef.current - 1, keepPlaying);
  }, [selectTrackIndex]);

  const nextTrack = useCallback(() => {
    const keepPlaying = isPlayingRef.current;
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

    const controller = controllerRef.current as
      | (SpotifyEmbedController & { seek?: (seconds: number) => void })
      | null;
    if (controller && typeof controller.seek === 'function') {
      try {
        controller.seek(clampedMs / 1000);
      } catch {
        // Ignore if controller does not support seek in current state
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
      positionMs,
      durationMs,
      hasInteracted,
      embedMode,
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
      positionMs,
      durationMs,
      hasInteracted,
      embedMode,
      selectTrackIndex,
      playSong,
      togglePlayPause,
      prevTrack,
      nextTrack,
      seekToMs,
      resolveArtwork,
    ]
  );

  const fallbackTrackId = currentSong.spotifyTrackId || queue[0]?.spotifyTrackId || '';

  return (
    <GlobalPlayerContext.Provider value={value}>
      {children}

      {/* Single shared native audio element for uploaded MP3 tracks */}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setPositionMs(e.currentTarget.currentTime * 1000)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDurationMs(e.currentTarget.duration * 1000);
          }
        }}
        className="hidden"
      />

      {/* Single persistent unobtrusive official Spotify controller iframe (non-zero box so Spotify playback/events stay active) */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 right-0 w-[300px] h-[80px] opacity-[0.004] pointer-events-none -z-10 overflow-hidden"
      >
        {embedMode === 'controller' ? (
          <div ref={hostRef} className="w-[300px] h-[80px]" />
        ) : (
          fallbackTrackId && (
            <iframe
              key={`${fallbackTrackId}-${fallbackKey}`}
              title="Spotify background player"
              src={`${buildTrackEmbedUrl(fallbackTrackId)}${wantsAutoplayRef.current ? '&autoplay=1' : ''}`}
              width="300"
              height="80"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              className="block w-[300px] h-[80px] border-0"
            />
          )
        )}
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
