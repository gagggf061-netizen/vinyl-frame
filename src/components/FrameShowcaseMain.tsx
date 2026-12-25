import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Info, Music, ShoppingBag, X } from 'lucide-react';
import { BLUE_VINYL_DISC_URL, FRAME_PRODUCTS } from '../data/catalog';
import {
  calculateFramePrice,
  formatMntPrice,
  FRAME_MATERIALS,
  FRAME_VERSIONS,
  FrameMaterialId,
  FrameVersionId,
  getMaterialInfo,
  getVersionInfo,
  isBluetoothAvailable,
} from '../data/frameVersions';
import { DiscAssignments, FrameBackgroundState, FrameProduct } from '../types';
import { FrameBackgroundPicker } from './FrameBackgroundPicker';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';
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
  onChangeFrameBackground: (next: FrameBackgroundState) => void;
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
  onChangeFrameBackground,
  onOpenSongsWindow,
  onOpenOrderWindow,
  isSitePlaying = false,
}: FrameShowcaseMainProps) {
  const [showVersionInfo, setShowVersionInfo] = useState(false);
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
  const activeMaterial = getMaterialInfo(selectedMaterial);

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
      setShowVersionInfo(false);
      return;
    }

    setBluetoothNote(null);
    if (verId !== 'bluetooth') {
      lastBaseVersionRef.current = verId;
    }

    if (selectedVersion === verId) {
      setShowVersionInfo((v) => !v);
    } else {
      onSelectVersion(verId);
      setShowVersionInfo(true);
    }
  };

  return (
    <section
      id="product"
      className="relative z-10 w-full text-[#0F1E3A] py-12 sm:py-16 lg:py-20 overflow-x-clip font-sans"
    >
      <div className="w-full max-w-[820px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-7">
        {/* Heading + assigned counter */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-end justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#2563EB]">Өөрийн жаазаа тохируулна уу</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[#0F1E3A] mt-0.5">
              {selectedFrame.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="glass-pill tabular-nums text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-full text-[#0F1E3A]">
              {assignedCount}/{selectedFrame.discCount}
            </span>
          </div>
        </motion.div>

        {/* Glass Frame Preview Card */}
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
          className="group relative block w-full text-left cursor-pointer focus:outline-none glass-card rounded-[32px] p-3.5 sm:p-6"
        >
          {/* Ambient glow pulse behind the frame */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-2 sm:-inset-4 rounded-[36px] blur-2xl transition-opacity duration-700 ${
              isSitePlaying ? 'opacity-90 animate-backlight-pulse' : 'opacity-45'
            }`}
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(96,165,250,0.52) 0%, rgba(56,189,248,0.22) 52%, rgba(56,189,248,0) 78%)',
            }}
          />

          <div
            style={{ aspectRatio: selectedFrame.aspectRatioCss }}
            className="relative z-10 w-full select-none rounded-xl overflow-hidden shadow-[0_24px_54px_rgba(15,30,58,0.22)] transition-transform duration-300 group-hover:scale-[1.008]"
          >
            <img
              src={selectedFrame.imageUrl}
              alt={selectedFrame.name}
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none"
            />

            {/* Custom inner backing behind all discs & clipped inside black border */}
            <FrameInnerBackgroundLayer frame={selectedFrame} background={frameBackground} />

            {/* Big disc visual overlay */}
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
                  isSitePlaying ? 'animate-vinyl-active' : ''
                }`}
              />
            </div>

            {/* Reflect all disc spots: blank silver vinyl when empty, clean artwork (NO text) when assigned */}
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
          </div>

          <p className="relative z-10 mt-3.5 text-center text-xs sm:text-sm font-semibold text-[#475D82] group-hover:text-[#2563EB] transition-colors">
            Жааз дээр дарж дуугаа сонгох цонх нээнэ үү
          </p>
        </motion.button>

        {/* Inner white backing background switcher */}
        <FrameBackgroundPicker
          value={frameBackground}
          onChange={onChangeFrameBackground}
        />

        {/* Glass Configurator Panel */}
        <div className="glass-card-strong rounded-[32px] p-5 sm:p-7 space-y-5">
          {/* 1. Disc count choices (6 / 9 / 12 / 16) */}
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-bold text-[#334B72]">Дискний тоо</p>
            <div className="flex flex-wrap items-center gap-2">
              {FRAME_PRODUCTS.map((frame) => {
                const active = frame.id === selectedFrame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => handleChooseFrameType(frame)}
                    aria-pressed={active}
                    className={`min-w-[64px] px-4 py-2.5 rounded-full text-sm font-bold border transition-all cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                      active
                        ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-[0_8px_20px_rgba(37,99,235,0.28)]'
                        : 'bg-white/80 text-[#0F1E3A] border-white hover:border-[#2563EB]/45 hover:text-[#2563EB]'
                    }`}
                  >
                    {frame.discCount}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Version choices */}
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-bold text-[#334B72]">Хувилбар</p>
            <div className="flex flex-wrap items-center gap-2">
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                      active
                        ? 'bg-[#0F1E3A] border-[#0F1E3A] text-white shadow-sm'
                        : unavailable
                          ? 'bg-white/50 border-white/70 text-[#7C8FAD] hover:border-[#2563EB]/40'
                          : 'bg-white/80 border-white text-[#334B72] hover:bg-white hover:text-[#0F1E3A]'
                    }`}
                  >
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>{ver.label}</span>
                  </button>
                );
              })}
            </div>

            {bluetoothNote && (
              <p
                role="status"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#2563EB]/25 bg-[#DBEAFE]/75 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1D4ED8]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bluetoothNote}</span>
              </p>
            )}
          </div>

          {/* 3. Material / Colour choice — NO addon/breakdown price chips */}
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-bold text-[#334B72]">Өнгө / материал</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FRAME_MATERIALS.map((mat) => {
                const active = selectedMaterial === mat.id;
                const subtitle =
                  mat.id === 'gradient-acrylic' ? 'Тунгалаг акрил өнгө' : 'Сонгодог хар винил';
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => onSelectMaterial(mat.id)}
                    aria-pressed={active}
                    className={`w-full rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 active:scale-[0.98] ${
                      active
                        ? 'bg-white border-[#2563EB] ring-2 ring-[#2563EB]/25 shadow-sm'
                        : 'bg-white/65 border-white hover:bg-white/90 hover:border-[#2563EB]/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-[#0F1E3A] leading-snug">
                        {mat.label}
                      </span>
                      <span className="block text-xs text-[#647AA0] mt-0.5">{subtitle}</span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`h-5 w-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                        active ? 'border-[#2563EB] bg-[#2563EB]' : 'border-[#CBD5E1] bg-white'
                      }`}
                    >
                      {active && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Single Clean Total Price Only (no breakdown lines) */}
          <div className="rounded-2xl bg-gradient-to-r from-[#EFF6FF] to-white border border-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-inner">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-[#647AA0]">Сонгосон тохиргоо</p>
              <p className="text-sm font-bold text-[#0F1E3A] leading-snug">
                {selectedFrame.shortName} · {activeVersion.label} · {activeMaterial.shortLabel}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xl sm:text-2xl font-bold text-[#2563EB] tabular-nums leading-tight whitespace-nowrap">
                Нийт үнэ: {formatMntPrice(pricing.totalPrice)}
              </p>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <motion.button
              type="button"
              onClick={onOpenSongsWindow}
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#0F1E3A] hover:bg-[#1E3A68] text-white px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-md"
            >
              <Music className="h-4 w-4 shrink-0" />
              <span>Дуу сонгох</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenOrderWindow}
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              className="animate-shimmer flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-7 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-[0_12px_28px_rgba(37,99,235,0.34)] tabular-nums"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>Авах — {formatMntPrice(pricing.totalPrice)}</span>
            </motion.button>
          </div>

          {/* Inline Version Info Panel */}
          <AnimatePresence initial={false}>
            {showVersionInfo && (
              <motion.div
                key={`info-${activeVersion.id}`}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-white bg-white/85 p-4 sm:p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0F1E3A]">{activeVersion.label}</h3>
                    <p className="text-xs sm:text-sm text-[#475D82] mt-0.5 leading-relaxed">
                      {activeVersion.shortDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVersionInfo(false)}
                    aria-label="Мэдээлэл хаах"
                    className="h-8 w-8 rounded-full hover:bg-[#E6F1FF] flex items-center justify-center text-[#475D82] shrink-0 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <p className="text-xs font-bold text-[#0F1E3A] mb-1.5">Давуу тал</p>
                  <ul className="space-y-1.5">
                    {activeVersion.advantages.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs sm:text-sm text-[#334B72] leading-relaxed"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 rounded-full bg-[#2563EB] shrink-0"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#E2ECFA]">
                  <p className="text-xs font-bold text-[#0F1E3A] mb-1">Хэрхэн ажилладаг</p>
                  <p className="text-xs sm:text-sm text-[#334B72] leading-relaxed">
                    {activeVersion.howItWorks}
                  </p>
                </div>

                {activeVersion.note && (
                  <p className="text-xs font-semibold text-[#2563EB]">{activeVersion.note}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
