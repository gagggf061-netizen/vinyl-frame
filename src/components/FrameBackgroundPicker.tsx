import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronDown, ImagePlus, RotateCcw } from 'lucide-react';
import {
  FRAME_BACKGROUND_PRESETS,
  getFrameBackgroundLabel,
  getFrameBackgroundStyle,
  isWhiteBackground,
} from '../data/frameBackgrounds';
import type { FrameBackgroundState } from '../types';

interface FrameBackgroundPickerProps {
  value: FrameBackgroundState;
  onChange: (next: FrameBackgroundState) => void;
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

export function FrameBackgroundPicker({ value, onChange }: FrameBackgroundPickerProps) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentLabel = getFrameBackgroundLabel(value);
  const isPlainWhite = isWhiteBackground(value);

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
      });
      setNotice('Арын зураг шинэчлэгдлээ.');
    } catch {
      setNotice('Зураг оруулж чадсангүй.');
    }
  };

  return (
    <div className="w-full rounded-2xl border border-black/12 bg-white shadow-sm overflow-hidden">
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
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-8 w-8 rounded-lg border border-black/20 shrink-0 shadow-inner"
            style={getFrameBackgroundStyle(value)}
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#141413] leading-tight">
              Арын зураг солих
            </p>
            <p className="text-xs text-[#525250] truncate mt-0.5">{currentLabel}</p>
          </div>
        </div>

        <ChevronDown
          className={`h-4.5 w-4.5 text-[#525250] shrink-0 transition-transform duration-200 ${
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
            className="overflow-hidden border-t border-black/8"
          >
            <div className="p-4 space-y-4">
              {/* Upload own picture & Reset to white buttons — large phone tap targets */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] hover:bg-[#912822] text-white px-5 py-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  <span>Өөрийн зураг оруулах</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onChange({ presetId: 'white', customImageUrl: null });
                    setNotice('Цагаан өнгө рүү буцаалаа.');
                  }}
                  disabled={isPlainWhite}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                    isPlainWhite
                      ? 'border-black/10 bg-[#F4F3EF] text-[#9A9A95] cursor-not-allowed'
                      : 'border-black/20 bg-white text-[#141413] hover:border-[#912822] hover:text-[#912822] cursor-pointer'
                  }`}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Цагаан болгох</span>
                </button>
              </div>

              {/* Saved custom photo quick re-select chip if available */}
              {value.customImageUrl && (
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
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    value.presetId === 'custom'
                      ? 'border-[#912822] bg-[#912822]/6'
                      : 'border-black/12 bg-[#FAF9F6] hover:border-black/30'
                  }`}
                >
                  <img
                    src={value.customImageUrl}
                    alt="Оруулсан арын зураг"
                    className="h-11 w-11 rounded-lg object-cover border border-black/15 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#141413]">Өөрийн зураг</p>
                    <p className="text-xs text-[#525250]">Оруулсан зургаа ашиглах</p>
                  </div>
                  {value.presetId === 'custom' && (
                    <span className="h-6 w-6 rounded-full bg-[#912822] text-white flex items-center justify-center shrink-0">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              )}

              {/* Preset swatches grid — big tap targets for phone */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#525250]">Бэлэн дэвсгэрүүд</p>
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
                        className={`flex items-center sm:flex-col sm:items-stretch gap-2.5 sm:gap-1.5 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#912822] bg-[#912822]/6 ring-1 ring-[#912822]'
                            : 'border-black/12 bg-white hover:border-black/35'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="relative h-10 w-10 sm:h-11 sm:w-full rounded-lg border border-black/15 shrink-0 flex items-center justify-center"
                          style={preset.style}
                        >
                          {active && (
                            <span className="h-5 w-5 rounded-full bg-[#912822] text-white flex items-center justify-center shadow">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-semibold text-[#141413] leading-tight sm:text-center">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {notice ? (
                <p className="text-xs font-semibold text-[#912822]">{notice}</p>
              ) : (
                <p className="text-xs text-[#525250] leading-relaxed">
                  Сонгосон дэвсгэр зөвхөн жаазны доторх цагаан хэсэгт орно. Модон хүрээ болон оноосон дуутай дискнүүд өөрчлөгдөхгүй.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
