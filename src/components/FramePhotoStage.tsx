import type { ReactNode, Ref } from 'react';
import { getFrameCroppedLayerStyle, UNIFIED_FRAME_ASPECT_RATIO } from '../data/catalog';
import type { FrameBackgroundState, FrameProduct } from '../types';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';

interface FramePhotoStageProps {
  frame: FrameProduct;
  frameBackground: FrameBackgroundState;
  cleanView?: boolean;
  outerRef?: Ref<HTMLDivElement>;
  className?: string;
  children: ReactNode;
}

/**
 * Shared frame viewport used by the main configurator, song-choosing window, and order
 * thumbnail. The outer box has one fixed aspect ratio (773 / 565) with overflow-hidden
 * and a dark composite-matched background so no white border or subpixel hairline can appear.
 * Inside, the frame photo, backing mask, big disc, and small disc slots share a single
 * crop-positioned layer so every disc overlay and drop target stays aligned to the photo.
 */
export function FramePhotoStage({
  frame,
  frameBackground,
  cleanView = false,
  outerRef,
  className = '',
  children,
}: FramePhotoStageProps) {
  return (
    <div
      ref={outerRef}
      style={{ aspectRatio: UNIFIED_FRAME_ASPECT_RATIO }}
      className={`relative overflow-hidden bg-[#141413] ${className}`}
    >
      <div className="absolute" style={getFrameCroppedLayerStyle(frame)}>
        <img
          src={frame.imageUrl}
          alt={frame.name}
          draggable={false}
          className="w-full h-full object-fill block pointer-events-none"
        />

        <FrameInnerBackgroundLayer
          frame={frame}
          background={frameBackground}
          cleanView={cleanView}
        />

        {children}
      </div>
    </div>
  );
}
