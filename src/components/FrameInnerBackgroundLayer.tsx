import { useMemo } from 'react';
import { UNIFIED_FRAME_ASPECT_RATIO } from '../data/catalog';
import { getFrameBackgroundStyle, isWhiteBackground } from '../data/frameBackgrounds';
import type { FrameBackgroundState, FrameProduct } from '../types';

interface FrameInnerBackgroundLayerProps {
  frame: FrameProduct;
  background: FrameBackgroundState;
}

/**
 * Renders the user-selected color, gradient, pattern, or uploaded photo
 * strictly inside the frame's inner white backing area — clipped inside the
 * black wooden frame border and masked out around the big disc and all small
 * discs so every disc and the wooden border remain crisp and unaltered.
 */
export function FrameInnerBackgroundLayer({
  frame,
  background,
}: FrameInnerBackgroundLayerProps) {
  const active = !isWhiteBackground(background);

  const maskDataUrl = useMemo(() => {
    const parts = UNIFIED_FRAME_ASPECT_RATIO.split('/').map((s) => Number(s.trim()));
    const w = parts.length === 2 && Number.isFinite(parts[0]) && parts[0] > 0 ? parts[0] : 773;
    const h = parts.length === 2 && Number.isFinite(parts[1]) && parts[1] > 0 ? parts[1] : 565;

    const { left, top, right, bottom } = frame.innerMatte;
    const ix = (left / 100) * w;
    const iy = (top / 100) * h;
    const iw = Math.max(0, w - ((left + right) / 100) * w);
    const ih = Math.max(0, h - ((top + bottom) / 100) * h);

    // Cut out the big disc and every small disc so original disc borders/art never get tinted
    const circles = [frame.bigDisc, ...frame.smallDiscs]
      .map((spot) => {
        const cx = (spot.cx / 100) * w;
        const cy = (spot.cy / 100) * h;
        const r = ((spot.width / 100) * w) / 2;
        return `<circle cx='${cx.toFixed(2)}' cy='${cy.toFixed(2)}' r='${Math.max(1, r - 0.5).toFixed(2)}' fill='black'/>`;
      })
      .join('');

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><rect width='${w}' height='${h}' fill='black'/><rect x='${ix.toFixed(2)}' y='${iy.toFixed(2)}' width='${iw.toFixed(2)}' height='${ih.toFixed(2)}' fill='white'/>${circles}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [frame.bigDisc, frame.innerMatte, frame.smallDiscs]);

  if (!active) return null;

  const isCustomPhoto = background.presetId === 'custom' && Boolean(background.customImageUrl);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-[2]"
      style={{
        WebkitMaskImage: maskDataUrl,
        maskImage: maskDataUrl,
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
      }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: `${frame.innerMatte.left}%`,
          top: `${frame.innerMatte.top}%`,
          right: `${frame.innerMatte.right}%`,
          bottom: `${frame.innerMatte.bottom}%`,
        }}
      >
        {isCustomPhoto ? (
          <img
            src={background.customImageUrl!}
            alt=""
            draggable={false}
            className="w-full h-full object-cover block"
          />
        ) : (
          <div className="w-full h-full" style={getFrameBackgroundStyle(background)} />
        )}

        {/* Subtle recessed shadow so the backing feels physically tucked inside the frame border */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.1)',
          }}
        />
      </div>
    </div>
  );
}
