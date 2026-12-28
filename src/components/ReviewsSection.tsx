import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { CUSTOMER_REVIEWS, CustomerReview, ReviewPhotoCrop } from '../data/reviews';
import { ReviewLightbox } from './ReviewLightbox';

const CARD_ASPECT = 4 / 3;

function getReviewerInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '★';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
}

/**
 * Computes CSS positioning so the clean product-only sub-rectangle inside a
 * real review screenshot fills the 4:3 image slot edge-to-edge (exact
 * object-cover semantics) with zero black letterbox bars, UI dots, or text.
 */
function getCroppedPhotoStyle(crop: ReviewPhotoCrop): React.CSSProperties {
  const safeSpanW = Math.max(10, crop.right - crop.left);
  const safeSpanH = Math.max(10, crop.bottom - crop.top);
  const cropPixelW = (safeSpanW / 100) * crop.imgW;
  const cropPixelH = (safeSpanH / 100) * crop.imgH;
  const cropAspect = cropPixelW / cropPixelH;

  let widthPct: number;
  let heightPct: number;

  if (cropAspect >= CARD_ASPECT) {
    // Crop is wider than 4:3 -> fit height cleanly inside the card
    heightPct = 10000 / safeSpanH;
    widthPct = (heightPct * (crop.imgW / crop.imgH)) / CARD_ASPECT;
  } else {
    // Crop is taller than 4:3 -> fit width cleanly inside the card
    widthPct = 10000 / safeSpanW;
    heightPct = widthPct * CARD_ASPECT * (crop.imgH / crop.imgW);
  }

  const visibleSpanW = 10000 / widthPct;
  const visibleSpanH = 10000 / heightPct;

  const desiredCx = crop.focusX ?? (crop.left + crop.right) / 2;
  const desiredCy = crop.focusY ?? (crop.top + crop.bottom) / 2;

  const minCx = crop.left + visibleSpanW / 2;
  const maxCx = crop.right - visibleSpanW / 2;
  const minCy = crop.top + visibleSpanH / 2;
  const maxCy = crop.bottom - visibleSpanH / 2;

  const clampedCx =
    minCx <= maxCx ? Math.max(minCx, Math.min(maxCx, desiredCx)) : (crop.left + crop.right) / 2;
  const clampedCy =
    minCy <= maxCy ? Math.max(minCy, Math.min(maxCy, desiredCy)) : (crop.top + crop.bottom) / 2;

  return {
    position: 'absolute',
    width: `${widthPct.toFixed(2)}%`,
    height: `${heightPct.toFixed(2)}%`,
    maxWidth: 'none',
    left: `${(50 - (clampedCx / 100) * widthPct).toFixed(2)}%`,
    top: `${(50 - (clampedCy / 100) * heightPct).toFixed(2)}%`,
  };
}

const ReviewerInitialBadge = React.memo(function ReviewerInitialBadge({
  name,
}: {
  name: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        borderColor: 'var(--glass-border)',
        backgroundColor: 'var(--chip-bg)',
        color: 'var(--ink)',
      }}
      className="h-10 w-10 rounded-full border shrink-0 flex items-center justify-center text-sm font-bold select-none transition-colors duration-700"
    >
      {getReviewerInitial(name)}
    </div>
  );
});

const ReviewPhotoSlot = React.memo(function ReviewPhotoSlot({
  src,
  alt,
  crop,
}: {
  src: string;
  alt: string;
  crop?: ReviewPhotoCrop;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      style={{ backgroundColor: 'var(--media-tint)' }}
      className="relative w-full aspect-[4/3] overflow-hidden shrink-0"
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          width={crop ? crop.imgW : 480}
          height={crop ? crop.imgH : 360}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          style={crop ? getCroppedPhotoStyle(crop) : undefined}
          className={
            crop
              ? 'object-cover object-center block select-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]'
              : 'w-full h-full object-cover object-center block select-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]'
          }
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs font-medium text-[var(--ink-muted)]">
          Зураггүй
        </div>
      )}
    </div>
  );
});

const ReviewCard = React.memo(function ReviewCard({
  review,
  index,
  onOpen,
  registerRef,
}: {
  review: CustomerReview;
  index: number;
  onOpen: (idx: number) => void;
  registerRef: (idx: number, el: HTMLButtonElement | null) => void;
}) {
  return (
    <div className="snap-start shrink-0 w-[82vw] max-w-[330px] sm:w-[320px] flex">
      <button
        ref={(el) => registerRef(index, el)}
        type="button"
        onClick={() => onOpen(index)}
        aria-label={`${review.name} сэтгэгдлийн зургийг томруулж үзэх`}
        style={{
          backgroundColor: 'var(--glass)',
          borderColor: 'var(--glass-border)',
          boxShadow: 'var(--card-shadow)',
          contain: 'layout style',
        }}
        className="group w-full h-full rounded-2xl border overflow-hidden flex flex-col text-left cursor-pointer transition-colors duration-500 hover:border-[var(--glass-border-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]/50 active:scale-[0.99]"
      >
        <ReviewPhotoSlot
          src={review.photo}
          alt={review.photoAlt || `${review.name} хэрэглэгчийн зураг`}
          crop={review.photoCrop}
        />

        {/* Card Body: Initial badge + Name + Stars + Comment */}
        <div className="p-4 flex-1 flex flex-col gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <ReviewerInitialBadge name={review.name} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[var(--ink)] truncate leading-tight transition-colors duration-700">
                {review.name}
              </p>
              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                <span
                  className="inline-flex items-center gap-0.5 shrink-0"
                  aria-label={`${review.rating} од`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < review.rating
                          ? 'fill-current text-[var(--star-filled)]'
                          : 'text-[var(--star-empty)]'
                      }`}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] truncate transition-colors duration-700">
                  {review.dateLabel}
                </span>
              </div>
            </div>
          </div>

          <p className="flex-1 text-[13.5px] leading-relaxed text-[var(--ink-soft)] break-words transition-colors duration-700">
            {review.comment}
          </p>
        </div>
      </button>
    </div>
  );
});

export const ReviewsSection = React.memo(function ReviewsSection() {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lastOpenedIndexRef = useRef<number | null>(null);

  const registerCardRef = useCallback((idx: number, el: HTMLButtonElement | null) => {
    cardRefs.current[idx] = el;
  }, []);

  const handleOpenLightbox = useCallback((idx: number) => {
    lastOpenedIndexRef.current = idx;
    setLightboxIndex(idx);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    const returnIdx = lastOpenedIndexRef.current;
    setLightboxIndex(null);
    if (returnIdx !== null) {
      window.setTimeout(() => {
        cardRefs.current[returnIdx]?.focus({ preventScroll: true });
      }, 0);
    }
  }, []);

  const averageRating = useMemo(() => {
    const sum = CUSTOMER_REVIEWS.reduce((acc, r) => acc + r.rating, 0);
    return (sum / CUSTOMER_REVIEWS.length).toFixed(1);
  }, []);

  const scrollByCard = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 460px' }}
      className="w-full bg-transparent text-[var(--ink)] py-10 sm:py-16 overflow-x-clip font-sans transition-colors duration-700"
    >
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header + average rating + desktop scroll arrows */}
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2
              id="reviews-heading"
              className="text-2xl sm:text-3xl font-bold text-[var(--ink)] leading-tight transition-colors duration-700"
            >
              Сэтгэгдэл
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--ink-soft)] transition-colors duration-700">
              <span
                className="inline-flex items-center gap-0.5 text-[var(--star-filled)]"
                aria-hidden="true"
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-current" />
                ))}
              </span>
              <span className="font-bold text-[var(--ink)] tabular-nums">{averageRating}</span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span className="tabular-nums font-medium">{CUSTOMER_REVIEWS.length} сэтгэгдэл</span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Өмнөх сэтгэгдэл"
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
              }}
              className="h-10 w-10 rounded-full border text-[var(--ink)] hover:opacity-85 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Дараагийн сэтгэгдэл"
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
              }}
              className="h-10 w-10 rounded-full border text-[var(--ink)] hover:opacity-85 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Equal-height horizontal scroll-snap review cards row */}
        <div
          ref={scrollRef}
          className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 custom-scroll scroll-row-x scroll-smooth touch-pan-x"
        >
          {CUSTOMER_REVIEWS.map((review, idx) => (
            <ReviewCard
              key={review.id}
              review={review}
              index={idx}
              onOpen={handleOpenLightbox}
              registerRef={registerCardRef}
            />
          ))}
        </div>
      </div>

      {lightboxIndex !== null && (
        <ReviewLightbox
          reviews={CUSTOMER_REVIEWS}
          currentIndex={lightboxIndex}
          onChangeIndex={setLightboxIndex}
          onClose={handleCloseLightbox}
        />
      )}
    </section>
  );
});
