import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Copy, Loader2, Music } from 'lucide-react';
import { BLUE_VINYL_DISC_URL } from '../data/catalog';
import { getFrameBackgroundLabel, getFrameBackgroundStyle } from '../data/frameBackgrounds';
import {
  calculateFramePrice,
  formatMntPrice,
  FrameMaterialId,
  FrameVersionId,
  getMaterialInfo,
  getVersionInfo,
} from '../data/frameVersions';
import { DiscAssignments, FrameBackgroundState, FrameProduct, Song } from '../types';
import { FrameInnerBackgroundLayer } from './FrameInnerBackgroundLayer';
import { AssignedDiscArtwork, BlankVinylDisc } from './VinylDiscPreview';

const ORDER_DRAFT_KEY = 'vinyl_frame_order_draft_v1';
const ORDERS_KEY = 'vinyl_frame_orders_v1';
const ORDERS_API_URL = 'https://lightaera.vercel.app/api/orders';

interface OrderDraft {
  name: string;
  phone: string;
  address: string;
}

function loadOrderDraft(): OrderDraft {
  try {
    const raw = localStorage.getItem(ORDER_DRAFT_KEY);
    if (!raw) return { name: '', phone: '', address: '' };
    const parsed = JSON.parse(raw) as Partial<OrderDraft>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      address: typeof parsed.address === 'string' ? parsed.address : '',
    };
  } catch {
    return { name: '', phone: '', address: '' };
  }
}

function formatSongDetailForOrder(song: Song | null | undefined, index: number): string {
  const num = index + 1;
  if (!song) return `${num}. хоосон`;
  const sourceRef =
    song.source === 'spotify'
      ? song.spotifyUrl ||
        (song.spotifyTrackId ? `https://open.spotify.com/track/${song.spotifyTrackId}` : 'Spotify')
      : song.source === 'mp3'
        ? `MP3: ${song.fileName || song.title}`
        : 'Демо';
  return `${num}. ${song.title} — ${song.artist} (${sourceRef})`;
}

function extractOrderCode(payload: unknown): string | null {
  if (!payload) return null;
  if (typeof payload === 'string') {
    const m = payload.match(/CS-\d+/i);
    return m ? m[0].toUpperCase() : payload.trim() || null;
  }
  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const candidates = [
      obj.code,
      obj.orderCode,
      obj.order_code,
      obj.id,
      obj.orderId,
      obj.order && typeof obj.order === 'object'
        ? (obj.order as Record<string, unknown>).code
        : null,
      obj.order && typeof obj.order === 'object'
        ? (obj.order as Record<string, unknown>).orderCode
        : null,
      obj.order && typeof obj.order === 'object'
        ? (obj.order as Record<string, unknown>).id
        : null,
      obj.data && typeof obj.data === 'object'
        ? (obj.data as Record<string, unknown>).code
        : null,
      obj.data && typeof obj.data === 'object'
        ? (obj.data as Record<string, unknown>).orderCode
        : null,
      obj.data && typeof obj.data === 'object'
        ? (obj.data as Record<string, unknown>).id
        : null,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim().length > 0) {
        return c.trim();
      }
      if (typeof c === 'number' && Number.isFinite(c)) {
        return String(c);
      }
    }
    try {
      const m = JSON.stringify(payload).match(/CS-\d+/i);
      if (m) return m[0].toUpperCase();
    } catch {
      // Ignore
    }
  }
  return null;
}

interface OrderWindowProps {
  selectedFrame: FrameProduct;
  selectedVersion: FrameVersionId;
  selectedMaterial: FrameMaterialId;
  assignments: DiscAssignments;
  uploadedCoverUrl?: string | null;
  frameBackground: FrameBackgroundState;
  onBack: () => void;
  onOpenSongs: () => void;
}

export function OrderWindow({
  selectedFrame,
  selectedVersion,
  selectedMaterial,
  assignments,
  uploadedCoverUrl,
  frameBackground,
  onBack,
  onOpenSongs,
}: OrderWindowProps) {
  const [orderDraft, setOrderDraft] = useState<OrderDraft>(() => loadOrderDraft());
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  useEffect(() => {
    try {
      localStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(orderDraft));
    } catch {
      // Ignore
    }
  }, [orderDraft]);

  const buildOrderDetailText = () => {
    const bgLabel = getFrameBackgroundLabel(frameBackground);
    const lines = [
      `Төрөл: ${selectedFrame.name} (${assignedCount}/${selectedFrame.discCount})`,
      `Хувилбар: ${activeVersion.label}`,
      `Өнгө / материал: ${activeMaterial.label}`,
      `Арын зураг: ${bgLabel}`,
      ...(pricing.materialAddon > 0
        ? [
            `Үндсэн үнэ: ${formatMntPrice(pricing.basePrice)}`,
            `Градиент акрил нэмэлт: +${formatMntPrice(pricing.materialAddon)}`,
          ]
        : [`Үндсэн үнэ: ${formatMntPrice(pricing.basePrice)}`]),
      `Нийт үнэ: ${formatMntPrice(pricing.totalPrice)}`,
      'Дуунууд:',
      ...Array.from({ length: selectedFrame.discCount }, (_, i) =>
        formatSongDetailForOrder(assignments[i], i)
      ),
    ];
    return lines.join('\n');
  };

  const buildCopySummaryText = () => {
    return [
      submittedCode ? `VINYL FRAME ЗАХИАЛГА (${submittedCode})` : 'VINYL FRAME ЗАХИАЛГА',
      `Нэр: ${orderDraft.name || '-'}`,
      `Утас: ${orderDraft.phone || '-'}`,
      `Хаяг: ${orderDraft.address || '-'}`,
      buildOrderDetailText(),
    ].join('\n');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = orderDraft.name.trim();
    const cleanPhone = orderDraft.phone.trim();
    const cleanAddress = orderDraft.address.trim();

    if (!cleanName) {
      setErrorMsg('Нэрээ оруулна уу.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Зөв утасны дугаар оруулна уу.');
      return;
    }
    if (!cleanAddress) {
      setErrorMsg('Хүргэлтийн хаягаа оруулна уу.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    const valuesDetail = buildOrderDetailText();
    const payload = {
      customer: {
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
      },
      total: pricing.totalPrice,
      items: [
        {
          name: 'VINYL FRAME',
          values: valuesDetail,
          price: pricing.totalPrice,
          image: '',
          qty: 1,
        },
      ],
    };

    try {
      const response = await fetch(ORDERS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get('content-type') || '';
      let data: unknown = null;
      if (contentType.includes('application/json')) {
        data = await response.json().catch(() => null);
      } else {
        data = await response.text().catch(() => null);
      }

      if (!response.ok) {
        const serverErr =
          data && typeof data === 'object'
            ? (data as Record<string, unknown>).error ||
              (data as Record<string, unknown>).message
            : null;
        throw new Error(
          typeof serverErr === 'string' && serverErr.trim()
            ? serverErr
            : `Захиалга илгээхэд алдаа гарлаа (${response.status}). Дахин оролдоно уу.`
        );
      }

      const orderCode = extractOrderCode(data);
      setSubmittedCode(orderCode);
      setSubmitted(true);

      try {
        const saved = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]') as unknown[];
        saved.push({
          createdAt: new Date().toISOString(),
          orderCode,
          ...payload,
        });
        localStorage.setItem(ORDERS_KEY, JSON.stringify(saved));
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message && !/failed to fetch/i.test(err.message)
          ? err.message
          : 'Сүлжээний алдаа гарлаа. Таны оруулсан мэдээлэл хадгалагдсан тул дахин илгээж үзнэ үү.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildCopySummaryText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] font-sans overflow-x-clip flex flex-col">
      {/* Clean single-column Top Bar */}
      <header className="w-full bg-[#F2EFE9]/95 border-b border-black/10 sticky top-0 z-30">
        <div className="max-w-[680px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/18 bg-white px-3.5 py-1.5 text-sm font-semibold text-[#141413] hover:border-[#912822] hover:text-[#912822] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Буцах</span>
          </button>

          <h1 className="text-base sm:text-lg font-bold text-[#141413] truncate">
            Захиалга өгөх
          </h1>

          <span className="w-[78px] shrink-0" aria-hidden="true" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-[680px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Chosen frame + version + material + backing + songs summary */}
        <div className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-start gap-4">
            <div
              style={{ aspectRatio: selectedFrame.aspectRatioCss }}
              className="relative w-28 sm:w-32 shrink-0 overflow-hidden shadow-md bg-[#EAEAE7]"
            >
              <img
                src={selectedFrame.imageUrl}
                alt={selectedFrame.name}
                className="w-full h-full object-cover block"
              />
              <FrameInnerBackgroundLayer frame={selectedFrame} background={frameBackground} />

              {/* Big disc overlay */}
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
                  className="w-full h-full object-cover rounded-full scale-[1.06]"
                />
              </div>

              {/* All small discs on thumbnail: blank silver vinyl or clean artwork, ZERO text */}
              {selectedFrame.smallDiscs.map((spot, idx) => {
                const assigned = assignments[idx];
                return (
                  <div
                    key={`ord-slot-${idx}`}
                    style={{
                      left: `${spot.cx}%`,
                      top: `${spot.cy}%`,
                      width: `${spot.width}%`,
                    }}
                    className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none"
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

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-semibold text-[#912822]">Сонгосон жааз</p>
              <h2 className="text-lg sm:text-xl font-bold text-[#141413] leading-snug">
                {selectedFrame.name}
              </h2>
              <p className="text-sm text-[#454542]">
                {activeVersion.label} · {activeMaterial.label}
              </p>
              <p className="text-xs text-[#525250] tabular-nums">
                Оноосон дуу: {assignedCount}/{selectedFrame.discCount}
              </p>
              <div className="pt-1 flex items-center gap-2 text-xs text-[#454542]">
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded border border-black/20 shrink-0"
                  style={getFrameBackgroundStyle(frameBackground)}
                />
                <span className="truncate">
                  <strong className="font-semibold text-[#141413]">Арын зураг:</strong>{' '}
                  {getFrameBackgroundLabel(frameBackground)}
                </span>
              </div>
            </div>
          </div>

          {/* Price / Total Summary Line with material add-on breakdown */}
          <div className="pt-3 border-t border-black/10 space-y-1.5">
            {pricing.materialAddon > 0 && (
              <>
                <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm text-[#525250]">
                  <span>
                    Үндсэн үнэ ({selectedFrame.shortName} · {activeVersion.label})
                  </span>
                  <span className="font-semibold text-[#141413] tabular-nums shrink-0">
                    {formatMntPrice(pricing.basePrice)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm text-[#525250]">
                  <span>Градиент акрил хувилбар</span>
                  <span className="font-semibold text-[#912822] tabular-nums shrink-0">
                    +{formatMntPrice(pricing.materialAddon)}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className="text-sm font-bold text-[#141413]">Нийт үнэ</span>
              <span className="text-xl sm:text-2xl font-bold text-[#912822] tabular-nums">
                {formatMntPrice(pricing.totalPrice)}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#F4F3EF] p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#141413]">
                Дууны жагсаалт ({assignedCount}/{selectedFrame.discCount})
              </p>
              <button
                type="button"
                onClick={onOpenSongs}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#912822] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Music className="h-3.5 w-3.5" />
                <span>{assignedCount > 0 ? 'Дуу засах' : 'Дуу сонгох'}</span>
              </button>
            </div>

            <ul className="space-y-1.5 text-xs sm:text-sm text-[#141413]">
              {Array.from({ length: selectedFrame.discCount }, (_, i) => {
                const song = assignments[i];
                if (!song) {
                  return (
                    <li key={i} className="flex items-center gap-2.5 text-[#7A7A75] leading-snug">
                      <span className="font-bold tabular-nums w-6 shrink-0">
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      <span>хоосон</span>
                    </li>
                  );
                }
                const sourceText =
                  song.source === 'spotify'
                    ? song.spotifyUrl ||
                      (song.spotifyTrackId
                        ? `https://open.spotify.com/track/${song.spotifyTrackId}`
                        : 'Spotify')
                    : song.source === 'mp3'
                      ? song.fileName || song.title
                      : 'Демо';
                return (
                  <li key={i} className="flex items-start gap-2.5 leading-snug break-words">
                    <span className="font-bold tabular-nums text-[#912822] w-6 shrink-0">
                      {String(i + 1).padStart(2, '0')}.
                    </span>
                    <span className="h-6 w-6 rounded-full overflow-hidden border border-black/15 shrink-0 mt-0.5">
                      <AssignedDiscArtwork song={song} uploadedCoverUrl={uploadedCoverUrl} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p>
                        <span className="font-semibold">{song.title}</span>
                        <span className="text-[#525250]"> — {song.artist}</span>
                      </p>
                      <p className="text-[11px] text-[#6B6B68] break-all">{sourceText}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Form or Success Confirmation with Returned Order Code */}
        {submitted ? (
          <div className="rounded-2xl border border-[#1DB954]/45 bg-white p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-full bg-[#1DB954]/15 text-[#168A3E] flex items-center justify-center shrink-0">
                <Check className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-[#141413]">
                  Захиалга амжилттай бүртгэгдлээ!
                </h2>
                {submittedCode && (
                  <p className="text-sm font-bold text-[#912822] mt-0.5 tabular-nums">
                    Захиалгын код: {submittedCode}
                  </p>
                )}
              </div>
            </div>

            {submittedCode && (
              <div className="rounded-xl bg-[#F4F3EF] border border-black/10 px-4 py-3 text-center">
                <p className="text-xs font-medium text-[#525250]">Таны захиалгын дугаар</p>
                <p className="text-2xl font-bold text-[#141413] tracking-wider tabular-nums mt-0.5">
                  {submittedCode}
                </p>
              </div>
            )}

            <p className="text-sm text-[#454542] leading-relaxed">
              Захиалга амжилттай илгээгдлээ. Та хүсвэл доорх товчоор захиалгын хураангуйгаа хуулан хадгалж авч болно.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] hover:bg-[#912822] text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Хууллаа' : 'Захиалга хуулах'}</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="rounded-full border border-black/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
              >
                Нүүр рүү буцах
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6 space-y-4 shadow-sm"
          >
            <h2 className="text-base sm:text-lg font-bold text-[#141413]">
              Холбоо барих мэдээлэл
            </h2>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#912822]/25 bg-[#912822]/8 text-[#912822] px-3.5 py-2.5 text-xs sm:text-sm font-semibold leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="order-win-name"
                  className="block text-sm font-semibold text-[#141413] mb-1.5"
                >
                  Нэр
                </label>
                <input
                  id="order-win-name"
                  type="text"
                  value={orderDraft.name}
                  disabled={submitting}
                  onChange={(e) =>
                    setOrderDraft((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Таны нэр"
                  className="w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-sm text-[#141413] focus:outline-none focus:border-[#141413] disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="order-win-phone"
                  className="block text-sm font-semibold text-[#141413] mb-1.5"
                >
                  Утас
                </label>
                <input
                  id="order-win-phone"
                  type="tel"
                  value={orderDraft.phone}
                  disabled={submitting}
                  onChange={(e) =>
                    setOrderDraft((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="Утасны дугаар"
                  className="w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-sm text-[#141413] focus:outline-none focus:border-[#141413] disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="order-win-address"
                  className="block text-sm font-semibold text-[#141413] mb-1.5"
                >
                  Хаяг
                </label>
                <textarea
                  id="order-win-address"
                  rows={3}
                  value={orderDraft.address}
                  disabled={submitting}
                  onChange={(e) =>
                    setOrderDraft((prev) => ({ ...prev, address: e.target.value }))
                  }
                  placeholder="Хот, дүүрэг, хороо, байр, тоот"
                  className="w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-sm text-[#141413] focus:outline-none focus:border-[#141413] resize-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#525250] hover:text-[#141413] cursor-pointer disabled:opacity-50"
              >
                <Copy className="h-4 w-4" />
                <span>{copied ? 'Хууллаа' : 'Хураангуй хуулах'}</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#912822] hover:bg-[#761E19] text-white px-8 py-3 text-sm font-bold transition-colors cursor-pointer shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Илгээж байна...' : 'Захиалга илгээх'}</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
