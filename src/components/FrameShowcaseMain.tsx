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
      className="relative w-full bg-[#EAEAE7] text-[#141413] py-12 sm:py-16 lg:py-20 border-t border-[#141413]/10 overflow-x-clip font-sans"
    >
      <div className="w-full max-w-[780px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-7">
        {/* Heading + live price + assigned counter */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-end justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#912822]">NFC винил дууны жааз</p>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-[#141413] mt-0.5">
              {selectedFrame.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="tabular-nums text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-full bg-white border border-black/15 text-[#141413]">
              {assignedCount}/{selectedFrame.discCount}
            </span>
          </div>
        </motion.div>

        {/* Large Frame Photo directly on page — tapping opens separate Songs window */}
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
          {/* Ambient warm backlight pulse behind the frame */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-3 sm:-inset-5 rounded-3xl transition-opacity duration-700 ${
              isSitePlaying ? 'opacity-100 animate-backlight-pulse' : 'opacity-45'
            }`}
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(255,196,102,0.58) 0%, rgba(255,148,54,0.22) 50%, rgba(255,148,54,0) 78%)',
            }}
          />

          <div
            style={{ aspectRatio: selectedFrame.aspectRatioCss }}
            className="relative z-10 w-full select-none shadow-[0_24px_54px_rgba(0,0,0,0.22)] transition-transform duration-300 group-hover:scale-[1.008]"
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
                className="w-full h-full object-cover rounded-full scale-[1.06]"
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

          <p className="mt-3 text-center text-xs sm:text-sm font-medium text-[#525250] group-hover:text-[#912822] transition-colors">
            Жааз дээр дарж дуугаа сонгох цонх нээнэ үү
          </p>
        </motion.button>

        {/* Inner white backing background switcher */}
        <FrameBackgroundPicker
          value={frameBackground}
          onChange={onChangeFrameBackground}
        />

        {/* Disc count, Version, Material/Colour & Dynamic Price */}
        <div className="space-y-4">
          {/* 1. Disc count choices (6 / 9 / 12 / 16) */}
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

          {/* 2. Version choices (Bluetooth-тэй / Цэнэглэдэг гэрэлтэй / Энгийн эргэдэг гэрэлтэй) */}
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-[#525250]">Хувилбар</p>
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white border-[#141413] text-[#141413] ring-1 ring-[#141413] shadow-sm'
                        : unavailable
                          ? 'bg-white/55 border-black/12 text-[#80807C] hover:border-[#912822]/45'
                          : 'bg-white/80 border-black/15 text-[#454542] hover:bg-white hover:text-[#141413]'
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
                className="inline-flex items-center gap-2 rounded-xl border border-[#912822]/25 bg-[#912822]/8 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#912822]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bluetoothNote}</span>
              </p>
            )}
          </div>

          {/* 3. Material / Colour choice (Винил +0₮ / Градиент акрил +11,000₮) */}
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

          {/* 4. Dynamic Price Summary Card */}
          <div className="rounded-2xl border border-black/12 bg-white p-4 shadow-sm space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-[#525250]">Сонгосон тохиргоо</p>
                <p className="text-sm font-bold text-[#141413] leading-snug">
                  {selectedFrame.shortName} · {activeVersion.label} · {activeMaterial.shortLabel}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-semibold text-[#525250]">Үнэ</p>
                <p className="text-2xl font-bold text-[#912822] tabular-nums leading-tight">
                  {formatMntPrice(pricing.totalPrice)}
                </p>
              </div>
            </div>

            {pricing.materialAddon > 0 && (
              <div className="pt-2 border-t border-black/8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525250]">
                <span className="tabular-nums">
                  Үндсэн: {formatMntPrice(pricing.basePrice)}
                </span>
                <span className="font-semibold text-[#912822] tabular-nums">
                  Градиент акрил: +{formatMntPrice(pricing.materialAddon)}
                </span>
              </div>
            )}
          </div>

          {/* Primary Action Buttons: Дуу сонгох & Авах */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSongsWindow}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] hover:bg-[#2B2D33] text-white px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Music className="h-4 w-4 shrink-0" />
              <span>Дуу сонгох</span>
            </button>

            <button
              type="button"
              onClick={onOpenOrderWindow}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#912822] hover:bg-[#761E19] text-white px-7 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm tabular-nums"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>Авах — {formatMntPrice(pricing.totalPrice)}</span>
            </button>
          </div>

          {/* Inline Version Info Panel (advantages & how it works from specs) */}
          <AnimatePresence initial={false}>
            {showVersionInfo && (
              <motion.div
                key={`info-${activeVersion.id}`}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-black/12 bg-white p-4 sm:p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#141413]">{activeVersion.label}</h3>
                    <p className="text-xs sm:text-sm text-[#525250] mt-0.5 leading-relaxed">
                      {activeVersion.shortDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVersionInfo(false)}
                    aria-label="Мэдээлэл хаах"
                    className="h-8 w-8 rounded-full hover:bg-black/8 flex items-center justify-center text-[#525250] shrink-0 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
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
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
