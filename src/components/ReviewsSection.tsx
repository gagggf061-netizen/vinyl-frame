import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { CUSTOMER_REVIEWS, CustomerReview } from '../data/reviews';

function getReviewerInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '★';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : trimmed[0]).toUpperCase();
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
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  return (
    <div
      style={{ backgroundColor: 'var(--media-tint)' }}
      className="relative w-full aspect-[4/3] overflow-hidden shrink-0"
    >
      <img
        src={src}
        alt={alt}
        width={480}
        height={360}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
});

const ReviewCard = React.memo(function ReviewCard({ review }: { review: CustomerReview }) {
  return (
    <article
      style={{
        backgroundColor: 'var(--glass)',
        borderColor: 'var(--glass-border)',
        boxShadow: 'var(--card-shadow)',
        contain: 'layout style',
      }}
      className="snap-start shrink-0 w-[82vw] max-w-[330px] sm:w-[320px] rounded-2xl border overflow-hidden flex flex-col transition-colors duration-700"
    >
      {/* Renders only when a real user photo file exists and loads cleanly */}
      {review.photo ? (
        <ReviewPhotoSlot
          src={review.photo}
          alt={review.photoAlt || `${review.name} хэрэглэгчийн зураг`}
        />
      ) : null}

      {/* Card Body: Initial badge + Name + Stars + Comment */}
      <div className="p-4 flex-1 flex flex-col gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ReviewerInitialBadge name={review.name} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--ink)] truncate leading-tight transition-colors duration-700">
              {review.name}
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className="inline-flex items-center gap-0.5"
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

        <p className="text-[13.5px] leading-relaxed text-[var(--ink-soft)] transition-colors duration-700">
          {review.comment}
        </p>
      </div>
    </article>
  );
});

export const ReviewsSection = React.memo(function ReviewsSection() {
  const scrollRef = useRef<HTMLDivElement | null>(null);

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
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 320px' }}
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

        {/* Horizontal scroll-snap review cards row */}
        <div
          ref={scrollRef}
          className="flex gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 custom-scroll scroll-row-x touch-pan-x"
        >
          {CUSTOMER_REVIEWS.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      </div>
    </section>
  );
});
