import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ImagePlus,
  Minus,
  Move,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { getFrameEffectiveInnerAspect } from '../data/catalog';
import {
  clampBackingOffset,
  clampBackingScale,
  FRAME_BACKGROUND_PRESETS,
  getCustomBackingTransformStyle,
  getFrameBackgroundLabel,
  getFrameBackgroundStyle,
} from '../data/frameBackgrounds';
import type { FrameBackgroundState, FrameProduct } from '../types';

interface FrameBackgroundPickerProps {
  value: FrameBackgroundState;
  onChange: (next: FrameBackgroundState) => void;
  frame?: FrameProduct;
}

/**
 * Downscales large uploaded photos to a compact JPEG data URL so they persist
 * reliably in localStorage without hitting storage quota limits.
 */
function compressImageToDataUrl(file: File, maxDimension = 1000, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Зураг уншиж чадсангүй.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Зураг уншиж чадсангүй.'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const largest = Math.max(img.width, img.height);
        if (largest <= maxDimension && rawUrl.length <= 450_000) {
          resolve(rawUrl);
          return;
        }
        const scale = largest > maxDimension ? maxDimension / largest : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function FrameBackgroundPicker({ value, onChange, frame }: FrameBackgroundPickerProps) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isEditingDrag, setIsEditingDrag] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startDist: number;
    startScale: number;
    startMidX: number;
    startMidY: number;
    startOffsetX: number;
    startOffsetY: number;
    lastX: number;
    lastY: number;
  } | null>(null);

  const currentLabel = getFrameBackgroundLabel(value);
  const isCustomActive = value.presetId === 'custom' && Boolean(value.customImageUrl);
  const currentScale = clampBackingScale(value.customImageScale);
  const currentOffsetX = clampBackingOffset(value.customImageOffsetX, currentScale);
  const currentOffsetY = clampBackingOffset(value.customImageOffsetY, currentScale);

  const editorAspectRatio = (() => {
    if (!frame) return '773 / 565';
    const { w, h } = getFrameEffectiveInnerAspect(frame);
    const iw = Math.max(10, w * (1 - (frame.innerMatte.left + frame.innerMatte.right) / 100));
    const ih = Math.max(10, h * (1 - (frame.innerMatte.top + frame.innerMatte.bottom) / 100));
    return `${iw.toFixed(1)} / ${ih.toFixed(1)}`;
  })();

  const applyTransform = (nextScale: number, nextX: number, nextY: number) => {
    const safeScale = clampBackingScale(nextScale);
    const safeX = clampBackingOffset(nextX, safeScale);
    const safeY = clampBackingOffset(nextY, safeScale);
    onChange({
      ...value,
      presetId: 'custom',
      customImageScale: safeScale,
      customImageOffsetX: safeX,
      customImageOffsetY: safeY,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Зөвхөн зураг файл оруулна уу.');
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange({
        presetId: 'custom',
        customImageUrl: dataUrl,
        customImageFileName: file.name,
        customImageFileType: file.type || 'image/*',
        customImageFileSize: file.size,
        customImageScale: 1,
        customImageOffsetX: 0,
        customImageOffsetY: 0,
      });
      setOpen(true);
      setNotice('Зургаа чирж, томруулж байрлуулна уу.');
    } catch {
      setNotice('Зураг оруулж чадсангүй.');
    }
  };

  const snapshotGesture = () => {
    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        startDist: 0,
        startScale: currentScale,
        startMidX: pts[0].x,
        startMidY: pts[0].y,
        startOffsetX: currentOffsetX,
        startOffsetY: currentOffsetY,
        lastX: pts[0].x,
        lastY: pts[0].y,
      };
    } else if (pts.length >= 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      gestureRef.current = {
        startDist: Math.max(12, Math.hypot(dx, dy)),
        startScale: currentScale,
        startMidX: (pts[0].x + pts[1].x) / 2,
        startMidY: (pts[0].y + pts[1].y) / 2,
        startOffsetX: currentOffsetX,
        startOffsetY: currentOffsetY,
        lastX: (pts[0].x + pts[1].x) / 2,
        lastY: (pts[0].y + pts[1].y) / 2,
      };
    } else {
      gestureRef.current = null;
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCustomActive) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsEditingDrag(true);
    snapshotGesture();
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !gestureRef.current || !stageRef.current) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pts = Array.from(pointersRef.current.values());
    const g = gestureRef.current;

    if (pts.length >= 2 && g.startDist > 0) {
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextScale = clampBackingScale(g.startScale * (dist / g.startDist));
      const dxPct = ((midX - g.startMidX) / rect.width) * 100;
      const dyPct = ((midY - g.startMidY) / rect.height) * 100;
      applyTransform(nextScale, g.startOffsetX + dxPct, g.startOffsetY + dyPct);
    } else if (pts.length === 1) {
      const dxPct = ((pts[0].x - g.startMidX) / rect.width) * 100;
      const dyPct = ((pts[0].y - g.startMidY) / rect.height) * 100;
      applyTransform(currentScale, g.startOffsetX + dxPct, g.startOffsetY + dyPct);
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      gestureRef.current = null;
      setIsEditingDrag(false);
    } else {
      snapshotGesture();
    }
  };

  const hasTransformChanged =
    currentScale > 1.001 || Math.abs(currentOffsetX) > 0.05 || Math.abs(currentOffsetY) > 0.05;

  return (
    <div
      style={{
        backgroundColor: 'var(--glass)',
        borderColor: 'var(--glass-border)',
        boxShadow: 'var(--card-shadow)',
      }}
      className="w-full rounded-2xl border overflow-hidden transition-colors duration-700"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Toggle header row labeled "Арын зураг солих" */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:brightness-[1.04] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-8 w-8 rounded-lg border shrink-0 shadow-inner"
            style={{ ...getFrameBackgroundStyle(value), borderColor: 'var(--glass-border)' }}
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--ink)] leading-tight transition-colors duration-700">
              Арын зураг солих
            </p>
            <p className="text-xs text-[var(--ink-soft)] truncate mt-0.5 transition-colors duration-700">
              {currentLabel}
            </p>
          </div>
        </div>

        <ChevronDown
          className={`h-4.5 w-4.5 text-[var(--ink-soft)] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[var(--divider)]"
          >
            <div className="p-4 space-y-4">
              {/* Upload own picture button */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    backgroundColor: 'var(--btn-secondary-bg)',
                    color: 'var(--btn-secondary-text)',
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full hover:opacity-92 px-5 py-3 text-sm font-semibold transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  <span>Өөрийн зураг оруулах</span>
                </button>
              </div>

              {/* Interactive backing image pan & zoom editor when custom photo is selected */}
              {isCustomActive && value.customImageUrl && (
                <div
                  style={{
                    backgroundColor: 'var(--media-tint)',
                    borderColor: 'var(--glass-border)',
                  }}
                  className="rounded-2xl border p-3 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                      <Move className="h-3.5 w-3.5 text-[var(--accent-price)]" />
                      <span>Зураг байрлуулах</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
                      {Math.round(currentScale * 100)}%
                    </span>
                  </div>

                  {/* Interactive drag + pinch-zoom frame area (touch-action strictly on this box) */}
                  <div
                    ref={stageRef}
                    onPointerDown={handleStagePointerDown}
                    onPointerMove={handleStagePointerMove}
                    onPointerUp={handleStagePointerEnd}
                    onPointerCancel={handleStagePointerEnd}
                    style={{ aspectRatio: editorAspectRatio }}
                    className={`relative w-full overflow-hidden rounded-xl border-2 border-[#141413]/85 bg-[#141413] touch-none select-none ${
                      isEditingDrag ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                  >
                    <img
                      src={value.customImageUrl}
                      alt="Арын зураг тохируулах"
                      draggable={false}
                      style={getCustomBackingTransformStyle(value)}
                      className={`w-full h-full object-cover block pointer-events-none ${
                        isEditingDrag ? 'will-change-transform' : ''
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 border border-white/25 rounded-[10px]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center"
                    >
                      <span className="rounded-full bg-black/72 px-2.5 py-0.5 text-[10px] font-medium text-white/95">
                        {currentScale <= 1.01
                          ? 'Эхлээд томруулаад чирж байрлуулна уу'
                          : 'Чирж зөөнө · Хоёр хуруугаар томруулна'}
                      </span>
                    </div>
                  </div>

                  {/* Zoom slider + +/- buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        applyTransform(currentScale - 0.15, currentOffsetX, currentOffsetY)
                      }
                      disabled={currentScale <= 1.001}
                      aria-label="Жижигрүүлэх"
                      style={{
                        backgroundColor: 'var(--glass-strong)',
                        borderColor: 'var(--glass-border)',
                      }}
                      className="h-9 w-9 rounded-full border text-[var(--ink)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-all"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={currentScale}
                      aria-label="Арын зургийн томруулалт"
                      onChange={(e) =>
                        applyTransform(Number(e.target.value), currentOffsetX, currentOffsetY)
                      }
                      className="flex-1 min-w-0 accent-[#912822] h-2 cursor-pointer"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        applyTransform(currentScale + 0.15, currentOffsetX, currentOffsetY)
                      }
                      disabled={currentScale >= 2.999}
                      aria-label="Томруулах"
                      style={{
                        backgroundColor: 'var(--glass-strong)',
                        borderColor: 'var(--glass-border)',
                      }}
                      className="h-9 w-9 rounded-full border text-[var(--ink)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-all"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    {hasTransformChanged && (
                      <button
                        type="button"
                        onClick={() => applyTransform(1, 0, 0)}
                        aria-label="Байрлал сэргээх"
                        style={{
                          backgroundColor: 'var(--glass-strong)',
                          borderColor: 'var(--glass-border)',
                        }}
                        className="h-9 w-9 rounded-full border text-[var(--ink-soft)] hover:text-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer transition-all"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Saved custom photo quick re-select chip if another preset is currently active */}
              {value.customImageUrl && !isCustomActive && (
                <button
                  type="button"
                  onClick={() => {
                    onChange({
                      ...value,
                      presetId: 'custom',
                      customImageUrl: value.customImageUrl,
                    });
                    setNotice('Оруулсан зургаа сонголоо.');
                  }}
                  style={{
                    backgroundColor: 'var(--media-tint)',
                    borderColor: 'var(--glass-border)',
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl border hover:opacity-92 text-left transition-all cursor-pointer"
                >
                  <img
                    src={value.customImageUrl}
                    alt="Оруулсан арын зураг"
                    className="h-11 w-11 rounded-lg object-cover border border-white/25 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--ink)]">Өөрийн зураг</p>
                    <p className="text-xs text-[var(--ink-soft)]">Оруулсан зургаа ашиглах</p>
                  </div>
                </button>
              )}

              {/* Preset swatches grid */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-soft)]">Бэлэн дэвсгэрүүд</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {FRAME_BACKGROUND_PRESETS.map((preset) => {
                    const active = value.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onChange({
                            ...value,
                            presetId: preset.id,
                            customImageUrl: value.customImageUrl,
                          });
                          setNotice(null);
                        }}
                        aria-pressed={active}
                        style={{
                          backgroundColor: active ? 'var(--glass-strong)' : 'var(--media-tint)',
                          borderColor: active ? 'var(--glass-border-strong)' : 'var(--glass-border)',
                        }}
                        className={`flex items-center sm:flex-col sm:items-stretch gap-2.5 sm:gap-1.5 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                          active ? 'ring-1 ring-[#912822]' : 'hover:opacity-92'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="relative h-10 w-10 sm:h-11 sm:w-full rounded-lg border border-black/20 shrink-0 flex items-center justify-center"
                          style={preset.style}
                        >
                          {active && (
                            <span className="h-5 w-5 rounded-full bg-[#912822] text-white flex items-center justify-center shadow">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-semibold text-[var(--ink)] leading-tight sm:text-center">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {notice ? (
                <p className="text-xs font-semibold text-[var(--accent-price)]">{notice}</p>
              ) : (
                <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
                  Сонгосон дэвсгэр зөвхөн жаазны доторх хэсэгт орно. Композит хавтан хүрээ болон оноосон дуутай дискнүүд өөрчлөгдөхгүй.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
