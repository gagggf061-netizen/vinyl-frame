import { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import {
  BLUE_VINYL_DISC_URL,
  FRAME_PRODUCTS,
  getFrameCroppedLayerStyle,
  getFrameEffectiveInnerAspect,
  UNIFIED_FRAME_ASPECT_RATIO,
} from '../data/catalog';
import { MONGOLIAN_TRACKS } from '../data/mongolianTracks';
import {
  ComposedFramePhotoSpec,
  CUSTOMER_REVIEWS,
  CustomerReview,
  REVIEWER_AVATARS_GRID,
} from '../data/reviews';
import type { FrameProduct } from '../types';

function getFrameById(id: ComposedFramePhotoSpec['frameId']): FrameProduct {
  return FRAME_PRODUCTS.find((f) => f.id === id) || FRAME_PRODUCTS[0];
}

/**
 * Clean product-only composed customer scene built from the real frame photos,
 * gradient/collage inner backing, and catalog disc covers — zero app UI or text.
 */
function ComposedReviewFramePhoto({ spec }: { spec: ComposedFramePhotoSpec }) {
  const frame = getFrameById(spec.frameId);

  const maskDataUrl = useMemo(() => {
    const { w, h } = getFrameEffectiveInnerAspect(frame);
    const { left, top, right, bottom } = frame.innerMatte;
    const ix = (left / 100) * w;
    const iy = (top / 100) * h;
    const iw = Math.max(0, w - ((left + right) / 100) * w);
    const ih = Math.max(0, h - ((top + bottom) / 100) * h);

    const circles = [frame.bigDisc, ...frame.smallDiscs]
      .map((spot) => {
        const cx = (spot.cx / 100) * w;
        const cy = (spot.cy / 100) * h;
        const r = ((spot.width / 100) * w) / 2;
        return `<circle cx='${cx.toFixed(2)}' cy='${cy.toFixed(2)}' r='${Math.max(1, r - 0.4).toFixed(2)}' fill='black'/>`;
      })
      .join('');

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><rect width='${w}' height='${h}' fill='black'/><rect x='${ix.toFixed(2)}' y='${iy.toFixed(2)}' width='${iw.toFixed(2)}' height='${ih.toFixed(2)}' fill='white'/>${circles}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [frame]);

  const collageArtUrls = useMemo(() => {
    const urls: string[] = [];
    const total = MONGOLIAN_TRACKS.length;
    for (let i = 0; i < 12; i++) {
      const track = MONGOLIAN_TRACKS[(spec.trackOffset + i * 3) % total];
      if (track?.artworkUrl) urls.push(track.artworkUrl);
    }
    return urls;
  }, [spec.trackOffset]);

  return (
    <div
      className="relative w-full h-full flex items-center justify-center p-5 overflow-hidden"
      style={{ background: spec.sceneBg }}
    >
      {/* Subtle natural daylight gradient wash across the room wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 22% 18%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(0,0,0,0) 62%, rgba(0,0,0,0.18) 100%)',
        }}
      />

      <div
        style={{
          aspectRatio: UNIFIED_FRAME_ASPECT_RATIO,
          transform: `rotate(${spec.tiltDeg ?? 0}deg)`,
        }}
        className="relative z-10 w-[92%] max-w-full overflow-hidden bg-[#141413] shadow-[0_18px_36px_rgba(0,0,0,0.34),0_4px_10px_rgba(0,0,0,0.2)]"
      >
        <div className="absolute" style={getFrameCroppedLayerStyle(frame)}>
          <img
            src={frame.imageUrl}
            alt={frame.name}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="w-full h-full object-fill block pointer-events-none"
          />

          {/* Custom backing strictly masked inside the wooden frame border */}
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
              {spec.backingMode === 'gradient' ? (
                <div
                  className="w-full h-full"
                  style={{ background: spec.backingGradient }}
                />
              ) : (
                <div
                  className={`w-full h-full grid grid-cols-4 grid-rows-3 gap-0 ${
                    spec.backingMode === 'mono-collage'
                      ? 'grayscale contrast-115 brightness-90'
                      : 'saturate-110 brightness-90'
                  }`}
                >
                  {collageArtUrls.map((url, idx) => (
                    <img
                      key={`${url}-${idx}`}
                      src={url}
                      alt=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-full object-cover block"
                    />
                  ))}
                </div>
              )}

              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  boxShadow:
                    'inset 0 2px 10px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(0,0,0,0.1)',
                }}
              />
            </div>
          </div>

          {/* Main large vinyl disc */}
          <div
            aria-hidden="true"
            style={{
              left: `${frame.bigDisc.cx}%`,
              top: `${frame.bigDisc.cy}%`,
              width: `${frame.bigDisc.width}%`,
            }}
            className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none"
          >
            <img
              src={BLUE_VINYL_DISC_URL}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="w-full h-full object-cover rounded-full scale-[1.06]"
            />
          </div>

          {/* Small disc artwork overlays from the real catalog */}
          {frame.smallDiscs.map((spot, idx) => {
            const track = MONGOLIAN_TRACKS[(spec.trackOffset + idx) % MONGOLIAN_TRACKS.length];
            const art = track?.artworkUrl;
            return (
              <div
                key={`rev-disc-${idx}`}
                aria-hidden="true"
                style={{
                  left: `${spot.cx}%`,
                  top: `${spot.cy}%`,
                  width: `${spot.width}%`,
                  background:
                    'repeating-radial-gradient(circle at center, #141416 0px, #141416 1.5px, #2A2A2E 2.4px, #161618 3.4px)',
                }}
                className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.3)]"
              >
                <div className="w-[74%] h-[74%] rounded-full overflow-hidden border border-white/30">
                  {art ? (
                    <img
                      src={art}
                      alt=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <span className="absolute w-[14%] h-[14%] rounded-full bg-[#F2EFE9] border border-black/30" />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ReviewerAvatar({ review }: { review: CustomerReview }) {
  return (
    <div
      style={{
        borderColor: 'var(--glass-border)',
        backgroundColor: 'var(--media-tint)',
      }}
      className="relative h-10 w-10 rounded-full overflow-hidden border shrink-0"
    >
      <img
        src={REVIEWER_AVATARS_GRID}
        alt={review.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        draggable={false}
        style={{
          width: '400%',
          height: '400%',
          left: `-${review.avatarCol * 100}%`,
          top: `-${review.avatarRow * 100}%`,
        }}
        className="absolute max-w-none object-cover pointer-events-none"
      />
    </div>
  );
}

export function ReviewsSection() {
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
              className="h-10 w-10 rounded-full border backdrop-blur-md text-[var(--ink)] hover:opacity-85 flex items-center justify-center transition-all cursor-pointer"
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
              className="h-10 w-10 rounded-full border backdrop-blur-md text-[var(--ink)] hover:opacity-85 flex items-center justify-center transition-all cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Horizontal scroll-snap review cards row (no page-level overflow) */}
        <div
          ref={scrollRef}
          className="flex gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 custom-scroll"
        >
          {CUSTOMER_REVIEWS.map((review) => (
            <article
              key={review.id}
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
                boxShadow: 'var(--card-shadow)',
              }}
              className="snap-start shrink-0 w-[82vw] max-w-[330px] sm:w-[320px] rounded-2xl border backdrop-blur-md overflow-hidden flex flex-col transition-colors duration-700"
            >
              {/* Product-only photo (4:3, zero UI/text/watermarks) */}
              <div
                style={{ backgroundColor: 'var(--media-tint)' }}
                className="relative w-full aspect-[4/3] overflow-hidden shrink-0"
              >
                {review.photo.kind === 'photo' ? (
                  <img
                    src={review.photo.src}
                    alt={review.photo.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{ objectPosition: review.photo.objectPosition || 'center center' }}
                    className="w-full h-full object-cover block"
                  />
                ) : (
                  <ComposedReviewFramePhoto spec={review.photo} />
                )}
              </div>

              {/* Card Body: Avatar + Name + Stars + Comment */}
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ReviewerAvatar review={review} />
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
          ))}
        </div>
      </div>
    </section>
  );
}
