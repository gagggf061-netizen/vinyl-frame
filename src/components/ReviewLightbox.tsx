import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Star, X } from 'lucide-react';
import type { CustomerReview } from '../data/reviews';

interface ReviewLightboxProps {
  reviews: readonly CustomerReview[];
  currentIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

function getReviewerInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '★';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

export function ReviewLightbox({
  reviews,
  currentIndex,
  onChangeIndex,
  onClose,
}: ReviewLightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const total = reviews.length;
  const safeIndex = ((currentIndex % total) + total) % total;
  const review = reviews[safeIndex];

  const goPrev = useCallback(() => {
    onChangeIndex((safeIndex - 1 + total) % total);
  }, [onChangeIndex, safeIndex, total]);

  const goNext = useCallback(() => {
    onChangeIndex((safeIndex + 1) % total);
  }, [onChangeIndex, safeIndex, total]);

  // Measure the exact remaining viewport box between header & caption so the image
  // can never overflow behind the caption card or toward the viewport edges.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) =>
          Math.abs(prev.w - rect.width) < 1 && Math.abs(prev.h - rect.height) < 1
            ? prev
            : { w: Math.floor(rect.width), h: Math.floor(rect.height) }
        );
      }
    };

    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, [safeIndex]);

  // Lock body scroll & restore on close; focus close button for accessibility
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Keyboard navigation: Escape, ArrowLeft, ArrowRight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, goPrev, goNext]);

  // Preload neighboring full images for instant switching
  useEffect(() => {
    const prevIdx = (safeIndex - 1 + total) % total;
    const nextIdx = (safeIndex + 1) % total;
    [reviews[prevIdx]?.photo, reviews[nextIdx]?.photo].forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [reviews, safeIndex, total]);

  // Reset drag offset on index change
  useEffect(() => {
    setDragOffsetX(0);
    setIsDragging(false);
  }, [safeIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    setIsDragging(true);
    setDragOffsetX(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current.active) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      setDragOffsetX(dx);
    }
  };

  const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current.active) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    pointerStartRef.current.active = false;
    setIsDragging(false);
    setDragOffsetX(0);

    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const imageFailed = Boolean(review.photo && failedSrcs[review.photo]);
  const imgMaxHeight =
    stageSize.h > 0
      ? `${stageSize.h}px`
      : 'calc(100dvh - 15rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))';
  const imgMaxWidth = stageSize.w > 0 ? `${stageSize.w}px` : '100%';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Сэтгэгдлийн зураг"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[120] h-[100dvh] max-h-[100dvh] w-full overflow-hidden grid grid-rows-[auto_minmax(0,1fr)_auto] gap-3 bg-black/95 text-white pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pt-[max(1rem,env(safe-area-inset-top))] sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] select-none"
    >
      {/* Row 1: Header (position counter + close button) */}
      <div className="flex items-center justify-between gap-4 shrink-0">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 tabular-nums">
          <span>
            {safeIndex + 1} / {total}
          </span>
        </span>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="h-10 w-10 rounded-full bg-white/14 hover:bg-white/24 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/60"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Row 2: Flexible image area — image strictly fits inside this row with zero overlap */}
      <div
        onClick={handleBackdropClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        className="relative min-h-0 min-w-0 w-full h-full overflow-hidden touch-pan-y flex items-center justify-center"
      >
        {/* Previous button pinned at outer left edge */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Өмнөх сэтгэгдэл"
            className="hidden sm:flex absolute left-0 z-10 h-11 w-11 rounded-full bg-white/14 hover:bg-white/26 border border-white/20 text-white items-center justify-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/60"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* Inner measured box with side gutters reserved for desktop arrows */}
        <div
          ref={stageRef}
          onClick={handleBackdropClick}
          className="relative min-h-0 min-w-0 w-full h-full sm:mx-16 flex items-center justify-center overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: dragOffsetX ? `translate3d(${dragOffsetX}px, 0, 0)` : undefined,
              transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="max-w-full max-h-full flex items-center justify-center"
          >
            {review.photo && !imageFailed ? (
              <img
                key={review.photo}
                src={review.photo}
                alt={review.photoAlt || `${review.name} хэрэглэгчийн бодит зураг`}
                draggable={false}
                onError={() =>
                  setFailedSrcs((prev) => ({ ...prev, [review.photo]: true }))
                }
                style={{
                  maxHeight: imgMaxHeight,
                  maxWidth: imgMaxWidth,
                }}
                className="block w-auto h-auto object-contain rounded-lg shadow-2xl"
              />
            ) : (
              <div className="px-6 py-10 rounded-2xl bg-white/8 border border-white/15 text-center text-sm text-white/75">
                Зураг ачаалагдсангүй
              </div>
            )}
          </div>
        </div>

        {/* Next button pinned at outer right edge */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Дараагийн сэтгэгдэл"
            className="hidden sm:flex absolute right-0 z-10 h-11 w-11 rounded-full bg-white/14 hover:bg-white/26 border border-white/20 text-white items-center justify-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/60"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Row 3: Caption card strictly BELOW image row — opaque surface, never overlaps photo */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl mx-auto rounded-2xl bg-[#161618] border border-white/15 px-4 py-3 sm:px-5 sm:py-3.5 space-y-2 max-h-[28dvh] overflow-y-auto custom-scroll"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              aria-hidden="true"
              className="h-9 w-9 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center text-sm font-bold shrink-0"
            >
              {getReviewerInitial(review.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate leading-tight">
                {review.name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className="inline-flex items-center gap-0.5"
                  aria-label={`${review.rating} од`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < review.rating
                          ? 'fill-current text-amber-400'
                          : 'text-white/25'
                      }`}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-medium text-white/65 truncate">
                  {review.dateLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Mobile prev / next controls neatly tucked in the panel header */}
          {total > 1 && (
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Өмнөх сэтгэгдэл"
                className="h-8 w-8 rounded-full bg-white/14 active:bg-white/28 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Дараагийн сэтгэгдэл"
                className="h-8 w-8 rounded-full bg-white/14 active:bg-white/28 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <p className="text-[13.5px] sm:text-sm leading-relaxed text-white/90 select-text max-h-[22vh] overflow-y-auto custom-scroll">
          {review.comment}
        </p>
      </div>
    </div>,
    document.body
  );
}
