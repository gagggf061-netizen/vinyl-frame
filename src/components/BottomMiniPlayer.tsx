import React, { useState } from 'react';
import { Loader2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useGlobalPlayer } from '../context/GlobalPlayerContext';
import { formatDuration } from '../data/catalog';

function getInitial(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '♪';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

export function BottomMiniPlayer({ adaptiveTheme = false }: { adaptiveTheme?: boolean }) {
  const {
    currentSong,
    currentArtworkUrl,
    isPlaying,
    isBuffering,
    positionMs,
    durationMs,
    togglePlayPause,
    prevTrack,
    nextTrack,
    seekToMs,
  } = useGlobalPlayer();

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showArt = Boolean(currentArtworkUrl && failedSrc !== currentArtworkUrl);
  const ratio = durationMs > 0 ? Math.max(0, Math.min(1, positionMs / durationMs)) : 0;

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || durationMs <= 0) return;
    const nextRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekToMs(nextRatio * durationMs);
  };

  return (
    <aside
      aria-label="Доод дуу тоглуулагч"
      data-player-control="true"
      className="fixed bottom-[max(0.7rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[min(calc(100%-1.25rem),480px)] pointer-events-auto"
    >
      <div
        style={
          adaptiveTheme
            ? {
                backgroundColor: 'var(--mini-player-bg)',
                borderColor: 'var(--mini-player-border)',
              }
            : undefined
        }
        className={`relative h-[66px] rounded-full backdrop-blur-xl border shadow-[0_14px_38px_rgba(0,0,0,0.24)] pl-2 pr-2.5 flex items-center gap-2.5 transition-colors duration-700 ${
          adaptiveTheme ? '' : 'bg-white/95 border-black/10'
        }`}
      >
        {/* Oversized protruding spinning vinyl disc overlapping above the bar */}
        <div
          className="relative -mt-6 w-[68px] h-[68px] shrink-0 rounded-full p-1 shadow-[0_12px_26px_rgba(0,0,0,0.3)] flex items-center justify-center"
          style={{
            background:
              'repeating-radial-gradient(circle at center, #111216 0px, #111216 2px, #292C33 3px, #14151A 4.2px)',
          }}
        >
          <div
            className="relative w-[84%] h-[84%] rounded-full overflow-hidden border border-white/40 flex items-center justify-center will-change-transform animate-vinyl-play"
            style={{
              animationPlayState: isPlaying ? 'running' : 'paused',
              ...(showArt
                ? undefined
                : {
                    background: `radial-gradient(circle at 28% 24%, ${currentSong.sleeveAccent} 0%, ${currentSong.sleeveBg} 72%, #141413 100%)`,
                  }),
            }}
          >
            {showArt && currentArtworkUrl ? (
              <img
                src={currentArtworkUrl}
                alt={currentSong.title}
                width={64}
                height={64}
                decoding="async"
                draggable={false}
                onError={() => setFailedSrc(currentArtworkUrl)}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <span className="text-lg font-bold text-white/95 select-none">
                {getInitial(currentSong.title)}
              </span>
            )}
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute w-[16%] h-[16%] rounded-full bg-[#F2EFE9] border border-black/35"
          />
        </div>

        {/* Title, Artist, Thin Progress Bar & m:ss Elapsed/Total */}
        <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p
              className={`text-[12.5px] font-bold leading-tight truncate transition-colors duration-700 ${
                adaptiveTheme ? 'text-[var(--ink)]' : 'text-[#141413]'
              }`}
            >
              {currentSong.title}
            </p>
            <span
              className={`text-[9.5px] font-semibold tabular-nums shrink-0 leading-tight transition-colors duration-700 ${
                adaptiveTheme ? 'text-[var(--ink-muted)]' : 'text-[#6B6B68]'
              }`}
            >
              {formatDuration(positionMs / 1000)}/{formatDuration(durationMs / 1000)}
            </span>
          </div>
          <p
            className={`text-[11px] font-medium leading-tight truncate transition-colors duration-700 ${
              adaptiveTheme ? 'text-[var(--ink-soft)]' : 'text-[#6B6B68]'
            }`}
          >
            {currentSong.artist}
          </p>
          <div
            role="slider"
            aria-label="Тоглуулж буй дууны явц"
            aria-valuemin={0}
            aria-valuemax={Math.round(durationMs / 1000)}
            aria-valuenow={Math.round(positionMs / 1000)}
            tabIndex={0}
            onClick={handleSeek}
            className="pt-1 pb-0.5 cursor-pointer"
          >
            <div
              style={
                adaptiveTheme ? { backgroundColor: 'var(--progress-track)' } : undefined
              }
              className={`w-full h-1 rounded-full overflow-hidden ${
                adaptiveTheme ? '' : 'bg-black/12'
              }`}
            >
              <div
                className="h-full rounded-full bg-[#912822] transition-[width] duration-150"
                style={{ width: `${ratio * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Transport Controls (Prev / Play-Pause / Next) */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-player-control="true"
            onClick={prevTrack}
            aria-label="Өмнөх дуу"
            className={`h-8 w-8 rounded-full flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
              adaptiveTheme
                ? 'text-[var(--ink)] hover:bg-black/10'
                : 'text-[#141413] hover:bg-black/8'
            }`}
          >
            <SkipBack className="h-4 w-4 fill-current" />
          </button>

          <button
            type="button"
            data-player-control="true"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Түр зогсоох' : 'Тоглуулах'}
            style={
              adaptiveTheme
                ? {
                    backgroundColor: 'var(--btn-secondary-bg)',
                    color: 'var(--btn-secondary-text)',
                  }
                : undefined
            }
            className={`h-9 w-9 rounded-full flex items-center justify-center active:scale-90 transition-all duration-500 cursor-pointer shadow-xs ${
              adaptiveTheme ? 'hover:opacity-90' : 'bg-[#141413] hover:bg-[#912822] text-white'
            }`}
          >
            {isBuffering && !isPlaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            data-player-control="true"
            onClick={nextTrack}
            aria-label="Дараагийн дуу"
            className={`h-8 w-8 rounded-full flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
              adaptiveTheme
                ? 'text-[var(--ink)] hover:bg-black/10'
                : 'text-[#141413] hover:bg-black/8'
            }`}
          >
            <SkipForward className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>
    </aside>
  );
}
