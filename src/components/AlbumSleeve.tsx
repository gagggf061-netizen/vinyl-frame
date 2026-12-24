import { useState } from 'react';
import { Song } from '../types';

interface AlbumSleeveProps {
  song: Song;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function AlbumSleeve({ song, size = 'md', className = '' }: AlbumSleeveProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (song.artworkUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#181A1E] shrink-0 ${className}`}
      >
        <img
          src={song.artworkUrl}
          alt={`${song.artist} — ${song.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const shapeVariant = song.seed % 4;
  const compact = size === 'xs' || size === 'sm';

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 flex flex-col justify-between ${className}`}
      style={{
        backgroundColor: song.sleeveBg,
        color: song.sleeveText,
      }}
    >
      {/* Subtle geometric vinyl pressing motif */}
      {shapeVariant === 0 && (
        <div
          className="pointer-events-none absolute -right-[22%] -top-[22%] h-[78%] w-[78%] rounded-full opacity-25"
          style={{
            border: `${compact ? '6px' : '12px'} solid ${song.sleeveAccent}`,
          }}
        />
      )}
      {shapeVariant === 1 && (
        <div
          className="pointer-events-none absolute -bottom-[18%] -left-[18%] h-[72%] w-[72%] rounded-full opacity-30"
          style={{ backgroundColor: song.sleeveAccent }}
        />
      )}
      {shapeVariant === 2 && (
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[32%] opacity-25"
          style={{ backgroundColor: song.sleeveAccent }}
        />
      )}
      {shapeVariant === 3 && (
        <div
          className="pointer-events-none absolute right-[12%] top-[12%] h-[42%] w-[42%] rounded-full opacity-85 flex items-center justify-center"
          style={{ backgroundColor: song.sleeveAccent }}
        >
          <div className="h-[24%] w-[24%] rounded-full" style={{ backgroundColor: song.sleeveBg }} />
        </div>
      )}

      {/* Top micro metadata */}
      {!compact && (
        <div className="relative z-10 flex items-center justify-between px-3 pt-2.5 text-[10px] tracking-[0.06em] opacity-75 font-mono">
          <span className="truncate">{song.year || (song.source === 'mp3' ? 'MP3' : 'LP')}</span>
          <span className="shrink-0">33⅓</span>
        </div>
      )}

      {/* Bottom sleeve title */}
      {!compact ? (
        <div className="relative z-10 px-3 pb-3 pt-2">
          <p className="font-display text-sm sm:text-base font-semibold leading-[1.08] tracking-tight truncate">
            {song.title}
          </p>
          <p className="mt-0.5 text-[11px] opacity-80 truncate">{song.artist}</p>
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full items-end p-1.5">
          <span
            className="block h-1.5 w-1.5 rounded-full opacity-90"
            style={{ backgroundColor: song.sleeveAccent }}
          />
        </div>
      )}
    </div>
  );
}
