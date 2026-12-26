import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, Music, ShoppingBag } from 'lucide-react';
import {
  BLUE_VINYL_DISC_URL,
  FRAME_PRODUCTS,
  UNIFIED_FRAME_OUTER_CLASS,
} from '../data/catalog';
import { CATALOG_TOTAL_COUNT } from '../data/mongolianTracks';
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
import { AssignedDiscArtwork, BlankVinylDisc } from './VinylDiscPreview';

interface FrameShowcaseMainProps {
  selectedFrame: FrameProduct;
  onSelectFrame: (frameId: string) => void;
  selectedVersion: FrameVersionId;
  onSelectVersion: (versionId: FrameVersionId) => void;
  selectedMaterial: FrameMaterialId;
  onSelectMaterial: (materialId: FrameMaterialId) => void;
  assignments: DiscAssignments;
  uploadedCoverUrl: string | null;
  frameBackground: FrameBackgroundState;
  cleanView: boolean;
  onToggleCleanView: () => void;
  onOpenSongsWindow: () => void;
  onOpenOrderWindow: () => void;
  isSitePlaying?: boolean;
}

export function FrameShowcaseMain({
  selectedFrame,
  onSelectFrame,
  selectedVersion,
  onSelectVersion,
  selectedMaterial,
  onSelectMaterial,
  assignments,
  uploadedCoverUrl,
  frameBackground,
  cleanView,
  onToggleCleanView,
  onOpenSongsWindow,
  onOpenOrderWindow,
  isSitePlaying = false,
}: FrameShowcaseMainProps) {
  const [bluetoothNote, setBluetoothNote] = useState<string | null>(null);
  const lastBaseVersionRef = useRef<Exclude<FrameVersionId, 'bluetooth'>>(
    selectedVersion === 'rechargeable' ? 'rechargeable' : 'standard'
  );

  const pricing = calculateFramePrice(
    selectedFrame.discCount,
    selectedVersion,
    selectedMaterial
  );
  const activeVersion = getVersionInfo(pricing.effectiveVersionId);

  let assignedCount = 0;
  for (let i = 0; i < selectedFrame.discCount; i++) {
    if (assignments[i]) assignedCount++;
  }

  const handleChooseFrameType = (frame: FrameProduct) => {
    onSelectFrame(frame.id);
    if (frame.discCount === 6 && selectedVersion === 'bluetooth') {
      const fallback = lastBaseVersionRef.current || 'standard';
      onSelectVersion(fallback);
      setBluetoothNote('6 дисктэйд Bluetooth байхгүй тул үндсэн хувилбарт шилжүүллээ.');
    } else {
      setBluetoothNote(null);
    }
  };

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
      className="relative w-full bg-[#EAEAE7] text-[#141413] py-10 sm:py-16 lg:py-20 border-t border-[#141413]/10 overflow-x-clip font-sans"
    >
      <div className="w-full max-w-[780px] mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
        {/* Heading + assigned counter */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-end justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#912822]">
              NFC винил дууны жааз · <span className="tabular-nums">{CATALOG_TOTAL_COUNT} дуу</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-[#141413] mt-0.5">
              {selectedFrame.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleCleanView}
              aria-pressed={cleanView}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition-colors cursor-pointer whitespace-nowrap ${
                cleanView
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#141413] border-black/15 hover:border-[#912822] hover:text-[#912822]'
              }`}
            >
              {cleanView ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>Цэвэр харах</span>
            </button>
            <span className="tabular-nums text-xs sm:text-sm font-bold px-3 py-1.5 rounded-full bg-white border border-black/15 text-[#141413]">
              {assignedCount}/{selectedFrame.discCount}
            </span>
          </div>
        </motion.div>

        {/* (a) FRAME DIRECTLY FIRST */}
        <motion.button
          type="button"
          onClick={onOpenSongsWindow}
          initial={{ opacity: 0, y: 22, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Жааз дээр дарж дуу сонгох цонх нээх"
          className="group relative block w-full text-left cursor-pointer focus:outline-none"
        >
          {/* Ambient warm backlight pulse behind the frame (honestly driven by playback) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-700 ${
              isSitePlaying ? 'opacity-100 animate-backlight-pulse' : 'opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(255,196,102,0.58) 0%, rgba(255,148,54,0.22) 50%, rgba(255,148,54,0) 78%)',
            }}
          />

          <FramePhotoStage
            frame={selectedFrame}
            frameBackground={frameBackground}
            cleanView={cleanView}
            className={`z-10 ${UNIFIED_FRAME_OUTER_CLASS} select-none shadow-[0_24px_54px_rgba(0,0,0,0.22)] transition-transform duration-300 group-hover:scale-[1.008]`}
          >

            {/* Big disc visual overlay (keeps spinning when playing) */}
            <div
              aria-hidden="true"
              style={{
                left: `${selectedFrame.bigDisc.cx}%`,
                top: `${selectedFrame.bigDisc.cy}%`,
                width: `${selectedFrame.bigDisc.width}%`,
              }}
              className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none"
            >
              <img
                src={BLUE_VINYL_DISC_URL}
                alt=""
                draggable={false}
                className={`w-full h-full object-cover rounded-full scale-[1.06] ${
                  isSitePlaying ? 'animate-vinyl-play' : ''
                }`}
              />
            </div>

            {/* Reflect all disc spots when cleanView is OFF */}
            {!cleanView &&
              selectedFrame.smallDiscs.map((spot, idx) => {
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
        </motion.button>

        {/* (b) SINGLE CLEAN TOTAL PRICE (no breakdown lines) */}
        <div className="flex items-center justify-center sm:justify-start pt-1">
          <p className="text-[clamp(1.9rem,7vw,2.6rem)] font-bold text-[#912822] tabular-nums leading-none tracking-tight">
            {formatMntPrice(pricing.totalPrice)}
          </p>
        </div>

        {/* (c) BOTH SELECTORS TOGETHER: disc count (6 / 9 / 12 / 16) AND material (vinyl / gradient) */}
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-[#525250]">Дискний тоо</p>
            <div className="flex flex-wrap items-center gap-2">
              {FRAME_PRODUCTS.map((frame) => {
                const active = frame.id === selectedFrame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => handleChooseFrameType(frame)}
                    aria-pressed={active}
                    className={`min-w-[60px] px-4 py-2.5 rounded-full text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-black/18 hover:border-[#912822] hover:text-[#912822]'
                    }`}
                  >
                    {frame.discCount}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-[#525250]">Өнгө / материал</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FRAME_MATERIALS.map((mat) => {
                const active = selectedMaterial === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => onSelectMaterial(mat.id)}
                    aria-pressed={active}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-white border-[#141413] ring-1 ring-[#141413] shadow-sm'
                        : 'bg-white/75 border-black/14 hover:bg-white hover:border-black/30'
                    }`}
                  >
                    <span className="text-sm font-bold text-[#141413] leading-snug">
                      {mat.label}
                    </span>
                    <span
                      className={`text-xs font-bold tabular-nums px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap ${
                        mat.addonPrice > 0
                          ? active
                            ? 'bg-[#912822] text-white'
                            : 'bg-[#912822]/10 text-[#912822]'
                          : 'bg-[#F0EFEA] text-[#525250]'
                      }`}
                    >
                      {mat.addonLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* (d) 'Авах' AND 'Дуу сонгох' SIDE BY SIDE */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenOrderWindow}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#912822] hover:bg-[#761E19] active:scale-[0.98] text-white px-4 sm:px-7 py-3.5 text-sm sm:text-base font-bold transition-all cursor-pointer whitespace-nowrap shadow-sm"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>Авах</span>
          </button>

          <button
            type="button"
            onClick={onOpenSongsWindow}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] hover:bg-[#2B2D33] active:scale-[0.98] text-white px-4 sm:px-6 py-3.5 text-sm sm:text-base font-bold transition-all cursor-pointer whitespace-nowrap shadow-sm"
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
                  className={`min-h-[54px] sm:min-h-[58px] rounded-2xl border px-1.5 py-2 sm:px-3.5 sm:py-3 text-center text-[11px] sm:text-sm font-bold leading-tight break-words transition-all cursor-pointer flex items-center justify-center min-w-0 ${
                    active
                      ? 'bg-[#141413] border-[#141413] text-white shadow-md ring-2 ring-[#912822]/30'
                      : unavailable
                        ? 'bg-white/55 border-black/12 text-[#80807C] hover:border-[#912822]/45'
                        : 'bg-white border-black/15 text-[#2D2D2A] hover:border-[#141413]'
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
              className="inline-flex items-center gap-2 rounded-xl border border-[#912822]/25 bg-[#912822]/8 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#912822]"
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
              className="rounded-2xl border border-black/12 bg-white p-4 sm:p-5 space-y-3 shadow-sm"
            >
              <div>
                <h3 className="text-base font-bold text-[#141413]">{activeVersion.label}</h3>
                <p className="text-xs sm:text-sm text-[#525250] mt-0.5 leading-relaxed">
                  {activeVersion.shortDesc}
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-[#141413] mb-1.5">Давуу тал</p>
                <ul className="space-y-1.5">
                  {activeVersion.advantages.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs sm:text-sm text-[#454542] leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 rounded-full bg-[#912822] shrink-0"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-black/8">
                <p className="text-xs font-bold text-[#141413] mb-1">Хэрхэн ажилладаг</p>
                <p className="text-xs sm:text-sm text-[#454542] leading-relaxed">
                  {activeVersion.howItWorks}
                </p>
              </div>

              {activeVersion.note && (
                <p className="text-xs font-medium text-[#912822]">{activeVersion.note}</p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
