import { BLUE_VINYL_DISC_URL, VINYL_LABEL_CIRCLE } from '../data/catalog';
import type { Song } from '../types';
import { AlbumSleeve } from './AlbumSleeve';

interface VinylDiscPreviewProps {
  labelImageUrl?: string;
  labelZoom?: number;
  labelOffsetX?: number;
  labelOffsetY?: number;
  isPlaying?: boolean;
  hideBlueLabel?: boolean;
  sizeClass?: string;
  className?: string;
  alt?: string;
}

/**
 * Displays the attached full black vinyl disc image with an optional customized
 * picture clipped tightly inside its center label circle while leaving the
 * black vinyl grooves untouched.
 */
export function VinylDiscPreview({
  labelImageUrl,
  labelZoom = 1,
  labelOffsetX = 0,
  labelOffsetY = 0,
  isPlaying = false,
  hideBlueLabel = false,
  sizeClass = 'w-full h-full',
  className = '',
  alt = 'Хар винил пянз',
}: VinylDiscPreviewProps) {
  const labelDiameter = hideBlueLabel
    ? VINYL_LABEL_CIRCLE.diameter + 2
    : VINYL_LABEL_CIRCLE.diameter;

  return (
    <div
      className={`relative rounded-full aspect-square overflow-hidden select-none ${sizeClass} ${className}`}
    >
      <div className="relative w-full h-full scale-[1.06]">
        <div
          className="relative w-full h-full animate-vinyl-play will-change-transform"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          <img
            src={BLUE_VINYL_DISC_URL}
            alt={alt}
            draggable={false}
            className="w-full h-full object-cover block pointer-events-none"
          />

          {(labelImageUrl || hideBlueLabel) && (
            <div
              style={{
                left: `${VINYL_LABEL_CIRCLE.cx}%`,
                top: `${VINYL_LABEL_CIRCLE.cy}%`,
                width: `${labelDiameter}%`,
              }}
              className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none flex items-center justify-center ${
                hideBlueLabel
                  ? 'bg-[#18191D] ring-1 ring-black/45 shadow-inner'
                  : ''
              }`}
            >
              {labelImageUrl ? (
                <img
                  src={labelImageUrl}
                  alt=""
                  draggable={false}
                  className="w-full h-full object-cover block select-none pointer-events-none will-change-transform"
                  style={{
                    transform: `translate(${labelOffsetX}%, ${labelOffsetY}%) scale(${labelZoom})`,
                    transformOrigin: 'center center',
                  }}
                />
              ) : null}

              {hideBlueLabel && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[11%] h-[11%] rounded-full bg-[#141413] ring-1 ring-white/45 shadow-sm"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Blank light-grey/silver vinyl placeholder disc shown in every empty frame
 * spot across 6/9/12/16 types so spots are always visibly full discs with rim,
 * grooves, and center label/spindle hole (zero text overlay).
 */
export function BlankVinylDisc({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full h-full rounded-full aspect-square overflow-hidden flex items-center justify-center border border-[#2C2C2E]/45 shadow-[inset_0_1px_3px_rgba(255,255,255,0.7),0_2px_6px_rgba(0,0,0,0.18)] ${className}`}
      style={{
        background:
          'repeating-radial-gradient(circle at center, #D8D8D6 0px, #D8D8D6 2px, #C7C7C4 2.8px, #E2E2E0 4.2px)',
      }}
    >
      {/* Subtle diagonal vinyl sheen */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'conic-gradient(from 35deg, rgba(255,255,255,0.52) 0deg, transparent 58deg, rgba(255,255,255,0.22) 205deg, transparent 260deg)',
        }}
      />
      {/* Center blank label circle */}
      <div className="relative z-10 w-[44%] h-[44%] rounded-full bg-[#ECECE9] border border-[#9E9E99]/60 shadow-inner flex items-center justify-center">
        {/* Spindle hole */}
        <span className="w-[22%] h-[22%] rounded-full bg-[#4A4A48]/80 ring-1 ring-white/60" />
      </div>
    </div>
  );
}

interface AssignedDiscArtworkProps {
  song: Song;
  uploadedCoverUrl?: string | null;
}

/**
 * Renders the full round artwork inside an assigned small frame disc slot,
 * honoring per-song custom vinyl label picture + zoom + pan when set.
 * Never overlays text on the disc.
 */
export function AssignedDiscArtwork({ song, uploadedCoverUrl }: AssignedDiscArtworkProps) {
  if (song.customLabelUrl) {
    const zoom = typeof song.customLabelZoom === 'number' ? song.customLabelZoom : 1;
    const offsetX = typeof song.customLabelOffsetX === 'number' ? song.customLabelOffsetX : 0;
    const offsetY = typeof song.customLabelOffsetY === 'number' ? song.customLabelOffsetY : 0;
    return (
      <img
        src={song.customLabelUrl}
        alt={song.title}
        draggable={false}
        className="w-full h-full object-cover block pointer-events-none"
        style={{
          transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      />
    );
  }

  const cover = uploadedCoverUrl || song.artworkUrl;
  if (cover) {
    return (
      <img
        src={cover}
        alt={song.title}
        width={120}
        height={120}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="w-full h-full object-cover block pointer-events-none"
      />
    );
  }

  return <AlbumSleeve song={song} size="xs" className="w-full h-full" />;
}
