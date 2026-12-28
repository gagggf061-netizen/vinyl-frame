import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Music, ShoppingBag } from 'lucide-react';
import { useGlobalPlayer } from '../context/GlobalPlayerContext';
import { useIsInViewport } from '../hooks/useIsInViewport';
import { UNIFIED_FRAME_OUTER_CLASS } from '../data/catalog';
import {
  calculateFramePrice,
  formatMntPrice,
  FRAME_MATERIALS,
  FRAME_VERSIONS,
  FrameMaterialId,
  FrameVersionId,
  getVersionInfo,
  isBluetoothAvailable,
} from '../data/frameVersions';
import { DiscAssignments, FrameBackgroundState, FrameProduct } from '../types';
import { FramePhotoStage } from './FramePhotoStage';
import { AssignedDiscArtwork, BlankVinylDisc, VinylDiscPreview } from './VinylDiscPreview';

interface FrameShowcaseMainProps {
  selectedFrame: FrameProduct;
  selectedVersion: FrameVersionId;
  onSelectVersion: (versionId: FrameVersionId) => void;
  selectedMaterial: FrameMaterialId;
  onSelectMaterial: (materialId: FrameMaterialId) => void;
  assignments: DiscAssignments;
  uploadedCoverUrl: string | null;
  frameBackground: FrameBackgroundState;
  onOpenSongsWindow: () => void;
  onOpenOrderWindow: () => void;
}

export const FrameShowcaseMain = React.memo(function FrameShowcaseMain({
  selectedFrame,
  selectedVersion,
  onSelectVersion,
  selectedMaterial,
  onSelectMaterial,
  assignments,
  uploadedCoverUrl,
  frameBackground,
  onOpenSongsWindow,
  onOpenOrderWindow,
}: FrameShowcaseMainProps) {
  const { currentSong, currentArtworkUrl, isPlaying, togglePlayPause } = useGlobalPlayer();
  const [bluetoothNote, setBluetoothNote] = useState<string | null>(null);
  const frameContainerRef = useRef<HTMLDivElement | null>(null);
  const isFrameVisible = useIsInViewport(frameContainerRef);
  const animateVisuals = isPlaying && isFrameVisible;
  const lastBaseVersionRef = useRef<Exclude<FrameVersionId, 'bluetooth'>>(
    selectedVersion === 'rechargeable' ? 'rechargeable' : 'standard'
  );

  const pricing = calculateFramePrice(
    selectedFrame.discCount,
    selectedVersion,
    selectedMaterial
  );
  const activeVersion = getVersionInfo(pricing.effectiveVersionId);

  const handleChooseVersion = (verId: FrameVersionId) => {
    if (verId === 'bluetooth' && !isBluetoothAvailable(selectedFrame.discCount)) {
      const fallback = lastBaseVersionRef.current || 'standard';
      onSelectVersion(fallback);
      setBluetoothNote('6 дисктэйд Bluetooth байхгүй');
      return;
    }

    setBluetoothNote(null);
    if (verId !== 'bluetooth') {
      lastBaseVersionRef.current = verId;
    }
    onSelectVersion(verId);
  };

  return (
    <section
      id="product"
      className="relative w-full bg-transparent text-[var(--ink)] pt-2 pb-10 sm:pt-4 sm:pb-14 lg:pt-6 lg:pb-16 overflow-x-clip font-sans transition-colors duration-700"
    >
      <div className="w-full max-w-[780px] mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
        {/* (a) FRAME DIRECTLY FIRST */}
        <motion.div
          ref={frameContainerRef}
          role="button"
          tabIndex={0}
          onClick={onOpenSongsWindow}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenSongsWindow();
            }
          }}
          initial={{ opacity: 0, y: 22, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Жааз дээр дарж дуу сонгох цонх нээх"
          className="group relative block w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#912822] rounded-sm"
        >
          {/* Ambient warm backlight pulse behind the frame (pauses visually when offscreen) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-700 ${
              isPlaying ? 'opacity-100 animate-backlight-pulse' : 'opacity-0'
            }`}
            style={{
              animationPlayState: animateVisuals ? 'running' : 'paused',
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(255,196,102,0.58) 0%, rgba(255,148,54,0.22) 50%, rgba(255,148,54,0) 78%)',
            }}
          />

          <FramePhotoStage
            frame={selectedFrame}
            frameBackground={frameBackground}
            cleanView={false}
            className={`z-10 ${UNIFIED_FRAME_OUTER_CLASS} select-none shadow-[0_12px_28px_rgba(0,0,0,0.28)] sm:shadow-[0_24px_56px_rgba(0,0,0,0.34)] transition-transform duration-300 group-hover:scale-[1.008]`}
          >
            {/* Big disc: displays current song artwork, spins when playing (keeps angle when paused/offscreen), tap toggles play/pause only */}
            <button
              type="button"
              data-big-disc-toggle="true"
              data-player-control="true"
              aria-label={isPlaying ? `${currentSong.title} — түр зогсоох` : `${currentSong.title} — тоглуулах`}
              aria-pressed={isPlaying}
              onClick={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              style={{
                left: `${selectedFrame.bigDisc.cx}%`,
                top: `${selectedFrame.bigDisc.cy}%`,
                width: `${selectedFrame.bigDisc.width}%`,
              }}
              className="absolute z-20 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 active:scale-[0.98] transition-transform"
            >
              <VinylDiscPreview
                labelImageUrl={currentArtworkUrl}
                isPlaying={animateVisuals}
                hideBlueLabel
                sizeClass="w-full h-full"
                alt={currentSong.title}
              />
            </button>

            {/* Small assigned & blank disc spots */}
            {selectedFrame.smallDiscs.map((spot, idx) => {
              const assigned = assignments[idx];
              return (
                <div
                  key={`${selectedFrame.id}-preview-${idx}`}
                  style={{
                    left: `${spot.cx}%`,
                    top: `${spot.cy}%`,
                    width: `${spot.width}%`,
                  }}
                  className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none flex items-center justify-center"
                >
                  {assigned ? (
                    <AssignedDiscArtwork song={assigned} uploadedCoverUrl={uploadedCoverUrl} />
                  ) : (
                    <BlankVinylDisc />
                  )}
                </div>
              );
            })}
          </FramePhotoStage>
        </motion.div>

        {/* (b) SINGLE CLEAN TOTAL PRICE (no breakdown lines) */}
        <div className="flex items-center justify-center sm:justify-start pt-1">
          <p className="text-[clamp(1.9rem,7vw,2.6rem)] font-bold text-[var(--accent-price)] tabular-nums leading-none tracking-tight transition-colors duration-700">
            {formatMntPrice(pricing.totalPrice)}
          </p>
        </div>

        {/* (c) MATERIAL SELECTOR (disc count selector lives inside SongPickerWindow) */}
        <div className="space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-[var(--ink-soft)] transition-colors duration-700">
            Дискний загвар / материал
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {FRAME_MATERIALS.map((mat) => {
              const active = selectedMaterial === mat.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => onSelectMaterial(mat.id)}
                  aria-pressed={active}
                  style={{
                    backgroundColor: active ? 'var(--glass-strong)' : 'var(--glass)',
                    borderColor: active ? 'var(--glass-border-strong)' : 'var(--glass-border)',
                    boxShadow: active ? 'var(--card-shadow)' : undefined,
                  }}
                  className="w-full rounded-2xl border px-4 py-3 text-left transition-colors duration-300 cursor-pointer flex items-center justify-between gap-3 hover:brightness-[1.04]"
                >
                  <span className="text-sm font-bold text-[var(--ink)] leading-snug transition-colors duration-700">
                    {mat.label}
                  </span>
                  <span
                    style={
                      mat.addonPrice > 0
                        ? active
                          ? { backgroundColor: '#912822', color: '#FFFFFF' }
                          : {
                              backgroundColor: 'var(--accent-soft-bg)',
                              color: 'var(--accent-soft-text)',
                            }
                        : {
                            backgroundColor: 'var(--chip-bg)',
                            color: 'var(--chip-text)',
                          }
                    }
                    className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap transition-colors duration-500"
                  >
                    {mat.addonLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* (d) 'Авах' AND 'Дуу сонгох' SIDE BY SIDE */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenOrderWindow}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#912822] hover:bg-[#761E19] active:scale-[0.98] text-white px-4 sm:px-7 py-3.5 text-sm sm:text-base font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm sm:shadow-md"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>Авах</span>
          </button>

          <button
            type="button"
            onClick={onOpenSongsWindow}
            style={{
              backgroundColor: 'var(--btn-secondary-bg)',
              color: 'var(--btn-secondary-text)',
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full active:scale-[0.98] hover:opacity-92 px-4 sm:px-6 py-3.5 text-sm sm:text-base font-bold transition-colors duration-500 cursor-pointer whitespace-nowrap shadow-sm sm:shadow-md"
          >
            <Music className="h-4 w-4 shrink-0" />
            <span>Дуу сонгох</span>
          </button>
        </div>

        {/* (e) THREE VERSIONS IN ONE ROW (3 columns even on mobile, compact responsive cards) */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5" role="group" aria-label="Хувилбар сонгох">
            {FRAME_VERSIONS.map((ver) => {
              const unavailable =
                ver.id === 'bluetooth' && !isBluetoothAvailable(selectedFrame.discCount);
              const active = pricing.effectiveVersionId === ver.id;
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => handleChooseVersion(ver.id)}
                  aria-pressed={active}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--btn-active-bg)',
                          borderColor: 'var(--btn-active-bg)',
                          color: 'var(--btn-active-text)',
                        }
                      : {
                          backgroundColor: 'var(--glass)',
                          borderColor: 'var(--glass-border)',
                          color: unavailable ? 'var(--ink-muted)' : 'var(--ink)',
                        }
                  }
                  className={`min-h-[54px] sm:min-h-[58px] rounded-2xl border px-1.5 py-2 sm:px-3.5 sm:py-3 text-center text-[11px] sm:text-sm font-bold leading-tight break-words transition-colors duration-300 cursor-pointer flex items-center justify-center min-w-0 ${
                    active ? 'shadow-sm ring-2 ring-[#912822]/40' : unavailable ? 'opacity-72' : 'hover:opacity-95'
                  }`}
                >
                  <span className="break-words">{ver.label}</span>
                </button>
              );
            })}
          </div>

          {bluetoothNote && (
            <p
              role="status"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-soft-text)',
                borderColor: 'var(--glass-border)',
              }}
              className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors duration-500"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{bluetoothNote}</span>
            </p>
          )}

          {/* Version info panel below the row */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`info-${activeVersion.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
                boxShadow: 'var(--card-shadow)',
              }}
              className="rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors duration-700"
            >
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">{activeVersion.label}</h3>
                <p className="text-xs sm:text-sm text-[var(--ink-soft)] mt-0.5 leading-relaxed">
                  {activeVersion.shortDesc}
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-[var(--ink)] mb-1.5">Давуу тал</p>
                <ul className="space-y-1.5">
                  {activeVersion.advantages.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--accent-price)] shrink-0"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-[var(--divider)]">
                <p className="text-xs font-bold text-[var(--ink)] mb-1">Хэрхэн ажилладаг</p>
                <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
                  {activeVersion.howItWorks}
                </p>
              </div>

              {activeVersion.note && (
                <p className="text-xs font-semibold text-[var(--accent-price)]">
                  {activeVersion.note}
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
});
