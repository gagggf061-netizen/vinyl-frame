import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArtworkBackdropLayer, useArtworkTheme } from '../context/ArtworkThemeContext';

function BackdropLayerSurface({
  layer,
  animateIn,
}: {
  layer: ArtworkBackdropLayer;
  animateIn: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [layer.artUrl]);

  const showImg = Boolean(layer.artUrl && !imgFailed);

  return (
    <motion.div
      initial={animateIn ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 overflow-hidden"
      style={{ background: layer.theme.gradientCss }}
    >
      {showImg && layer.artUrl && (
        <img
          src={layer.artUrl}
          alt=""
          width={640}
          height={640}
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.32] blur-[58px] saturate-135 transition-opacity duration-700 ${
            layer.theme.isLight ? 'opacity-68' : 'opacity-78'
          }`}
        />
      )}

      {/* Single continuous atmospheric veil integrated into the same layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: layer.theme.veilCss }}
      />
    </motion.div>
  );
}

/**
 * Viewport-fixed continuous artwork-derived background sitting behind the entire
 * main page so hero, frame, controls, details, reviews, and footer flow on one
 * seamless surface with smooth crossfades on every song change.
 */
export function ContinuousSongBackdrop({ active }: { active: boolean }) {
  const { activeLayer, previousLayer, theme } = useArtworkTheme();

  // Keep overscroll / html / body color synchronized with the active song while on main view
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
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{
        backgroundColor: theme.pageBg,
        transition: 'background-color 900ms cubic-bezier(0.22, 1, 0.36, 1)',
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
}
