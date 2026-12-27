import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArtworkBackdropLayer, useArtworkTheme } from '../context/ArtworkThemeContext';

const BackdropLayerSurface = React.memo(function BackdropLayerSurface({
  layer,
  animateIn,
}: {
  layer: ArtworkBackdropLayer;
  animateIn: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = layer.blurredArtUrl || layer.artUrl;
  const isPreblurred = Boolean(layer.blurredArtUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImg = Boolean(src && !imgFailed);

  return (
    <motion.div
      initial={animateIn ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 overflow-hidden"
      style={{
        background: layer.theme.gradientCss,
        transform: 'translateZ(0)',
        willChange: animateIn ? 'opacity' : 'auto',
      }}
    >
      {showImg && src && (
        <img
          src={src}
          alt=""
          width={64}
          height={64}
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          style={{ transform: 'translateZ(0) scale(1.18)' }}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500 ${
            isPreblurred ? '' : 'blur-[24px] saturate-125'
          } ${layer.theme.isLight ? 'opacity-68' : 'opacity-78'}`}
        />
      )}

      {/* Single continuous atmospheric veil integrated into the same composited layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: layer.theme.veilCss }}
      />
    </motion.div>
  );
});

/**
 * Viewport-fixed continuous artwork-derived background using a pre-blurred static
 * bitmap layer baked once per song change so mobile scroll stays silky at 60fps
 * without live backdrop-filter or large CSS blur repaints.
 */
export const ContinuousSongBackdrop = React.memo(function ContinuousSongBackdrop({
  active,
}: {
  active: boolean;
}) {
  const { activeLayer, previousLayer, theme } = useArtworkTheme();

  // Keep overscroll / html / body color synchronized with the active song
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
    document.documentElement.style.backgroundColor = theme.pageBg;
    document.body.style.backgroundColor = theme.pageBg;
    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
    };
  }, [active, theme.pageBg]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[100lvh] z-0 pointer-events-none overflow-hidden select-none"
      style={{
        backgroundColor: theme.pageBg,
        contain: 'strict',
        transform: 'translateZ(0)',
        transition: 'background-color 850ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Keep previous artwork fully visible underneath until the new artwork fades over it */}
      {previousLayer && (
        <BackdropLayerSurface
          key={`prev-${previousLayer.key}`}
          layer={previousLayer}
          animateIn={false}
        />
      )}

      <BackdropLayerSurface
        key={`curr-${activeLayer.key}`}
        layer={activeLayer}
        animateIn={Boolean(previousLayer)}
      />
    </div>
  );
});
