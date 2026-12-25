import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ImagePlus,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { BLUE_VINYL_DISC_URL, VINYL_LABEL_CIRCLE } from '../data/catalog';
import type { Song } from '../types';

export interface CustomLabelData {
  customLabelUrl?: string;
  customLabelZoom: number;
  customLabelOffsetX: number;
  customLabelOffsetY: number;
}

interface VinylLabelEditorModalProps {
  song: Song;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onClose: () => void;
  onAddToFrame: (song: Song, label: CustomLabelData) => void;
}

function compressLabelImage(file: File, maxDim = 900, quality = 0.84): Promise<string> {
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
        if (largest <= maxDim && rawUrl.length <= 360_000) {
          resolve(rawUrl);
          return;
        }
        const scale = largest > maxDim ? maxDim / largest : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function VinylLabelEditorModal({
  song,
  isPlaying,
  onTogglePlay,
  onClose,
  onAddToFrame,
}: VinylLabelEditorModalProps) {
  const [labelUrl, setLabelUrl] = useState<string | undefined>(song.customLabelUrl);
  const [zoom, setZoom] = useState<number>(
    typeof song.customLabelZoom === 'number' ? clamp(song.customLabelZoom, 1, 3) : 1
  );
  const [offsetX, setOffsetX] = useState<number>(
    typeof song.customLabelOffsetX === 'number' ? clamp(song.customLabelOffsetX, -50, 50) : 0
  );
  const [offsetY, setOffsetY] = useState<number>(
    typeof song.customLabelOffsetY === 'number' ? clamp(song.customLabelOffsetY, -50, 50) : 0
  );
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const labelCircleRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragAnchorRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Зөвхөн зураг файл оруулна уу.');
      return;
    }
    try {
      const dataUrl = await compressLabelImage(file);
      setLabelUrl(dataUrl);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setNotice('Зураг орлоо — хуруугаараа чирж, томруулж байрлуулна уу.');
    } catch {
      setNotice('Зураг оруулж чадсангүй.');
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!labelUrl) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pts = Array.from(activePointersRef.current.values());
    if (pts.length === 1) {
      dragAnchorRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
      pinchStartRef.current = null;
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
      dragAnchorRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!labelUrl || !activePointersRef.current.has(e.pointerId)) return;
    e.preventDefault();
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(activePointersRef.current.values());

    if (pts.length === 2 && pinchStartRef.current) {
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = clamp(
        Number((pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)).toFixed(2)),
        1,
        3
      );
      setZoom(nextZoom);
      return;
    }

    if (pts.length === 1 && dragAnchorRef.current && labelCircleRef.current) {
      const rect = labelCircleRef.current.getBoundingClientRect();
      const size = Math.max(1, rect.width);
      const dxPct = ((e.clientX - dragAnchorRef.current.x) / size) * 100;
      const dyPct = ((e.clientY - dragAnchorRef.current.y) / size) * 100;
      setOffsetX(clamp(Math.round(dragAnchorRef.current.ox + dxPct), -50, 50));
      setOffsetY(clamp(Math.round(dragAnchorRef.current.oy + dyPct), -50, 50));
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) pinchStartRef.current = null;
    if (pts.length === 1) {
      dragAnchorRef.current = { x: pts[0].x, y: pts[0].y, ox: offsetX, oy: offsetY };
    } else if (pts.length === 0) {
      dragAnchorRef.current = null;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Пянзны зураг тохируулах"
      className="fixed inset-0 z-[80] sky-canvas text-[#0F1E3A] font-sans flex flex-col overflow-y-auto"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Clean single-column Top Bar */}
      <header className="w-full bg-white/65 backdrop-blur-xl border-b border-white/80 sticky top-0 z-20">
        <div className="max-w-[560px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-sm font-semibold text-[#0F1E3A] hover:text-[#2563EB] transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Буцах</span>
          </button>

          <h2 className="text-base font-bold text-[#0F1E3A] truncate">{song.title}</h2>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Зогсоох' : 'Тоглуулах'}
            className="h-9 w-9 rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] flex items-center justify-center shrink-0 cursor-pointer shadow-sm"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current ml-0.5" />
            )}
          </button>
        </div>
      </header>

      <div className="flex-1 w-full max-w-[560px] mx-auto px-4 sm:px-6 py-6 pb-10 flex flex-col items-center gap-6">
        {/* Huge Full Black Vinyl Disc with Editable Center Blue Label Circle */}
        <div className="relative w-[min(86vw,340px)] aspect-square rounded-full overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.32)] bg-[#111113] select-none">
          <div className="relative w-full h-full scale-[1.06]">
            {/* Full black vinyl image spins only when playing AND user isn't actively dragging/pinching */}
            <img
              src={BLUE_VINYL_DISC_URL}
              alt="Хар винил пянз"
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none"
            />

            {/* Exact Center Blue Label Circle — drag & pinch to position/fit */}
            <div
              ref={labelCircleRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                left: `${VINYL_LABEL_CIRCLE.cx}%`,
                top: `${VINYL_LABEL_CIRCLE.cy}%`,
                width: `${VINYL_LABEL_CIRCLE.diameter}%`,
              }}
              className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden ${
                labelUrl
                  ? 'cursor-grab active:cursor-grabbing touch-none ring-2 ring-white/80'
                  : 'ring-2 ring-white/50'
              }`}
            >
              {labelUrl && (
                <img
                  src={labelUrl}
                  alt="Пянзны төв зураг"
                  draggable={false}
                  className="w-full h-full object-cover block select-none pointer-events-none will-change-transform"
                  style={{
                    transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-xs sm:text-sm text-[#475D82] leading-relaxed max-w-[360px]">
          {notice
            ? notice
            : labelUrl
              ? 'Төв дугуй доторх зургийг хуруугаараа чирж байршуулаад, доорх гулгуураар томруулж эсвэл жижигрүүлээрэй.'
              : '“Зураг солих” товчоор пянзны цэнхэр төв хэсэгт өөрийн хүссэн зургаа оруулна уу.'}
        </p>

        {/* Controls Card */}
        <div className="w-full glass-card-strong rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0F1E3A] hover:bg-[#1E3A68] text-white px-5 py-3 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-4 w-4 shrink-0" />
              <span>Зураг солих</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffsetX(0);
                setOffsetY(0);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white bg-white/85 hover:text-[#2563EB] text-[#0F1E3A] px-4 py-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Байрлал сэргээх</span>
            </button>
          </div>

          {/* Zoom slider + +/- buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#475D82]">
              <span>Хэмжээ (томруулах / жижигрүүлэх)</span>
              <span className="tabular-nums text-[#0F1E3A]">{Math.round(zoom * 100)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Жижигрүүлэх"
                disabled={!labelUrl}
                onClick={() => setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 1, 3))}
                className="h-10 w-10 rounded-full border border-white bg-white/90 flex items-center justify-center text-[#0F1E3A] disabled:opacity-40 cursor-pointer shrink-0 shadow-sm"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                disabled={!labelUrl}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Зургийн хэмжээ"
                className="flex-1 accent-[#2563EB] disabled:opacity-40 cursor-pointer"
              />

              <button
                type="button"
                aria-label="Томруулах"
                disabled={!labelUrl}
                onClick={() => setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 1, 3))}
                className="h-10 w-10 rounded-full border border-white bg-white/90 flex items-center justify-center text-[#0F1E3A] disabled:opacity-40 cursor-pointer shrink-0 shadow-sm"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Primary Action: Add MP3 + Customized Vinyl Label to Frame */}
        <button
          type="button"
          onClick={() =>
            onAddToFrame(song, {
              customLabelUrl: labelUrl,
              customLabelZoom: zoom,
              customLabelOffsetX: offsetX,
              customLabelOffsetY: offsetY,
            })
          }
          className="w-full rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-7 py-3.5 text-base font-bold shadow-[0_12px_28px_rgba(37,99,235,0.34)] transition-colors cursor-pointer"
        >
          Жаазанд нэмэх
        </button>
      </div>
    </div>
  );
}
