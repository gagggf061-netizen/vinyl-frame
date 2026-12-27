import { RefObject, useEffect, useState } from 'react';

/**
 * Tracks whether a DOM element is near or inside the viewport so visual-only
 * CSS animations (spinning discs, backlight pulses) can pause while scrolled
 * away. Audio playback is never tied to this hook.
 */
export function useIsInViewport(
  ref: RefObject<Element | null>,
  rootMargin = '120px 0px'
): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0, rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}
