import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Loader2,
  Music,
} from 'lucide-react';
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
import { FramePhotoStage } from './FramePhotoStage';
import { AssignedDiscArtwork, BlankVinylDisc } from './VinylDiscPreview';

const ORDER_DRAFT_KEY = 'vinyl_frame_order_draft_v1';
const ORDERS_KEY = 'vinyl_frame_orders_v1';
const ORDERS_API_URL = 'https://lightaera.vercel.app/api/orders';

interface OrderDraft {
  name: string;
  phone: string;
  address: string;
}

interface OrderSlotRecord {
  slotIndex: number;
  status: 'assigned' | 'empty';
  title: string;
  artist: string;
  sourceType: 'spotify' | 'mp3' | 'demo' | 'empty';
  spotifyTrackId: string;
  spotifyUrl: string;
  youtubeId: string;
  youtubeUrl: string;
  artworkUrl: string;
  mp3FileName: string;
  mp3FileType: string;
  mp3FileSize: number | null;
  hasCustomDiscLabel: boolean;
}

interface OrderBackingRecord {
  presetId: string;
  label: string;
  isUploadedCustom: boolean;
  imageUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number | null;
}

function isSafeExternalUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

function sanitizeExportUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('blob:') || url.startsWith('data:')) return '';
  return url;
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula prefixes while keeping URLs and normal text intact
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildSlotRecord(song: Song | null | undefined, index: number): OrderSlotRecord {
  const slotIndex = index + 1;
  if (!song) {
    return {
      slotIndex,
      status: 'empty',
      title: '',
      artist: '',
      sourceType: 'empty',
      spotifyTrackId: '',
      spotifyUrl: '',
      youtubeId: '',
      youtubeUrl: '',
      artworkUrl: '',
      mp3FileName: '',
      mp3FileType: '',
      mp3FileSize: null,
      hasCustomDiscLabel: false,
    };
  }

  const spotifyTrackId = song.source === 'spotify' ? song.spotifyTrackId || '' : '';
  const spotifyUrl =
    song.source === 'spotify'
      ? sanitizeExportUrl(song.spotifyUrl) ||
        (spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : '')
      : '';
  const youtubeId = song.source === 'spotify' ? song.youtubeId || '' : '';
  const youtubeUrl =
    song.source === 'spotify'
      ? sanitizeExportUrl(song.youtubeUrl) ||
        (youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : '')
      : '';
  const artworkUrl = sanitizeExportUrl(song.artworkUrlLarge || song.artworkUrl);

  return {
    slotIndex,
    status: 'assigned',
    title: song.title,
    artist: song.artist,
    sourceType: song.source,
    spotifyTrackId,
    spotifyUrl,
    youtubeId,
    youtubeUrl,
    artworkUrl,
    mp3FileName: song.source === 'mp3' ? song.fileName || song.title : '',
    mp3FileType: song.source === 'mp3' ? song.fileType || '' : '',
    mp3FileSize: song.source === 'mp3' && typeof song.fileSize === 'number' ? song.fileSize : null,
    hasCustomDiscLabel: Boolean(song.customLabelUrl),
  };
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

function formatSongDetailForOrder(record: OrderSlotRecord): string {
  if (record.status === 'empty') return `${record.slotIndex}. хоосон`;
  const parts = [`${record.slotIndex}. ${record.title} — ${record.artist} [${record.sourceType}]`];
  if (record.spotifyTrackId) parts.push(`id=${record.spotifyTrackId}`);
  if (record.spotifyUrl) parts.push(`link=${record.spotifyUrl}`);
  if (record.youtubeUrl) parts.push(`yt=${record.youtubeUrl}`);
  if (record.artworkUrl) parts.push(`art=${record.artworkUrl}`);
  if (record.mp3FileName) {
    const sizeText = formatBytes(record.mp3FileSize);
    const meta = [record.mp3FileType, sizeText].filter(Boolean).join(', ');
    parts.push(`mp3=${record.mp3FileName}${meta ? ` (${meta})` : ''}`);
  }
  if (record.hasCustomDiscLabel) parts.push('customLabel=yes');
  return parts.join(' | ');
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

  const slotRecords = useMemo<OrderSlotRecord[]>(
    () =>
      Array.from({ length: selectedFrame.discCount }, (_, i) =>
        buildSlotRecord(assignments[i], i)
      ),
    [assignments, selectedFrame.discCount]
  );

  const assignedCount = useMemo(
    () => slotRecords.filter((r) => r.status === 'assigned').length,
    [slotRecords]
  );

  const backingRecord = useMemo<OrderBackingRecord>(() => {
    const isUploadedCustom =
      frameBackground.presetId === 'custom' && Boolean(frameBackground.customImageUrl);
    return {
      presetId: frameBackground.presetId,
      label: getFrameBackgroundLabel(frameBackground),
      isUploadedCustom,
      imageUrl: isUploadedCustom ? sanitizeExportUrl(frameBackground.customImageUrl) : '',
      fileName: isUploadedCustom ? frameBackground.customImageFileName || 'custom-backing.jpg' : '',
      fileType: isUploadedCustom ? frameBackground.customImageFileType || '' : '',
      fileSize:
        isUploadedCustom && typeof frameBackground.customImageFileSize === 'number'
          ? frameBackground.customImageFileSize
          : null,
    };
  }, [frameBackground]);

  const canDownloadBackingImage =
    frameBackground.presetId === 'custom' &&
    Boolean(
      frameBackground.customImageUrl &&
        !frameBackground.customImageUrl.startsWith('blob:')
    );

  const structuredOrderSpec = useMemo(
    () => ({
      discCount: selectedFrame.discCount,
      assignedCount,
      frameId: selectedFrame.id,
      frameName: selectedFrame.name,
      frameVersionId: activeVersion.id,
      frameVersion: activeVersion.label,
      materialId: activeMaterial.id,
      material: activeMaterial.label,
      totalPrice: pricing.totalPrice,
      backing: backingRecord,
      discs: slotRecords,
    }),
    [
      activeMaterial.id,
      activeMaterial.label,
      activeVersion.id,
      activeVersion.label,
      assignedCount,
      backingRecord,
      pricing.totalPrice,
      selectedFrame.discCount,
      selectedFrame.id,
      selectedFrame.name,
      slotRecords,
    ]
  );

  useEffect(() => {
    try {
      localStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(orderDraft));
    } catch {
      // Ignore
    }
  }, [orderDraft]);

  const buildOrderDetailText = () => {
    const backingMeta = backingRecord.isUploadedCustom
      ? `${backingRecord.label} (${backingRecord.fileName}${
          backingRecord.fileType ? `, ${backingRecord.fileType}` : ''
        }${backingRecord.fileSize ? `, ${formatBytes(backingRecord.fileSize)}` : ''}${
          backingRecord.imageUrl ? `, url=${backingRecord.imageUrl}` : ''
        })`
      : `${backingRecord.label} [preset=${backingRecord.presetId}]`;

    const lines = [
      `Төрөл: ${selectedFrame.name} (${assignedCount}/${selectedFrame.discCount})`,
      `Дискний тоо: ${selectedFrame.discCount}`,
      `Хувилбар: ${activeVersion.label}`,
      `Өнгө / материал: ${activeMaterial.label}`,
      `Арын зураг: ${backingMeta}`,
      `Нийт үнэ: ${formatMntPrice(pricing.totalPrice)}`,
      'Дуунууд:',
      ...slotRecords.map(formatSongDetailForOrder),
      'JSON:',
      JSON.stringify(structuredOrderSpec),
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

  const handleDownloadCsv = () => {
    const headers = [
      'orderCode',
      'slotIndex',
      'status',
      'title',
      'artist',
      'sourceType',
      'spotifyTrackId',
      'spotifyUrl',
      'youtubeId',
      'youtubeUrl',
      'artworkUrl',
      'mp3FileName',
      'mp3FileType',
      'mp3FileSize',
      'hasCustomDiscLabel',
      'discCount',
      'frameVersion',
      'material',
      'totalPriceMnt',
      'backingPresetId',
      'backingLabel',
      'backingImageUrl',
      'backingFileName',
      'backingFileType',
      'backingFileSize',
    ];

    const rows = slotRecords.map((rec) =>
      [
        submittedCode || '',
        rec.slotIndex,
        rec.status,
        rec.title,
        rec.artist,
        rec.sourceType,
        rec.spotifyTrackId,
        rec.spotifyUrl,
        rec.youtubeId,
        rec.youtubeUrl,
        rec.artworkUrl,
        rec.mp3FileName,
        rec.mp3FileType,
        rec.mp3FileSize ?? '',
        rec.hasCustomDiscLabel ? 'yes' : 'no',
        selectedFrame.discCount,
        activeVersion.label,
        activeMaterial.label,
        pricing.totalPrice,
        backingRecord.presetId,
        backingRecord.label,
        backingRecord.imageUrl,
        backingRecord.fileName,
        backingRecord.fileType,
        backingRecord.fileSize ?? '',
      ]
        .map(csvEscape)
        .join(',')
    );

    // UTF-8 BOM ensures Cyrillic characters open properly in Excel
    const csv = `\uFEFF${headers.join(',')}\r\n${rows.join('\r\n')}\r\n`;
    const fileSlug = submittedCode || `vinyl-frame-${selectedFrame.discCount}d`;
    triggerFileDownload(csv, `${fileSlug}-songs.csv`, 'text/csv;charset=utf-8;');
  };

  const handleDownloadJson = () => {
    const exportPayload = {
      orderCode: submittedCode || null,
      exportedAt: new Date().toISOString(),
      ...structuredOrderSpec,
    };
    const fileSlug = submittedCode || `vinyl-frame-${selectedFrame.discCount}d`;
    triggerFileDownload(
      JSON.stringify(exportPayload, null, 2),
      `${fileSlug}-order.json`,
      'application/json;charset=utf-8;'
    );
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

    const firstArtworkUrl =
      slotRecords.find((r) => isSafeExternalUrl(r.artworkUrl))?.artworkUrl || '';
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
          image: firstArtworkUrl,
          qty: 1,
        },
      ],
      orderDetails: structuredOrderSpec,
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
            <FramePhotoStage
              frame={selectedFrame}
              frameBackground={frameBackground}
              className="w-28 sm:w-32 shrink-0 shadow-md"
            >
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
            </FramePhotoStage>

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
              <div className="pt-1 flex items-center gap-2 text-xs text-[#454542] flex-wrap">
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded border border-black/20 shrink-0"
                  style={getFrameBackgroundStyle(frameBackground)}
                />
                <span className="truncate">
                  <strong className="font-semibold text-[#141413]">Арын зураг:</strong>{' '}
                  {backingRecord.label}
                </span>
                {canDownloadBackingImage && frameBackground.customImageUrl && (
                  <a
                    href={frameBackground.customImageUrl}
                    download={backingRecord.fileName || 'backing-image.jpg'}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#912822] hover:underline shrink-0"
                  >
                    <Download className="h-3 w-3" />
                    <span>Татах</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Price / Total Summary Line (single total only) */}
          <div className="pt-3 border-t border-black/10">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-bold text-[#141413]">Нийт үнэ</span>
              <span className="text-xl sm:text-2xl font-bold text-[#912822] tabular-nums">
                {formatMntPrice(pricing.totalPrice)}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#F4F3EF] p-3.5 sm:p-4 space-y-3">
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

            <ul className="space-y-2 text-xs sm:text-sm text-[#141413]">
              {slotRecords.map((rec, i) => {
                const song = assignments[i];
                if (!song || rec.status === 'empty') {
                  return (
                    <li key={i} className="flex items-center gap-2.5 text-[#7A7A75] leading-snug">
                      <span className="font-bold tabular-nums w-6 shrink-0">
                        {String(rec.slotIndex).padStart(2, '0')}.
                      </span>
                      <span>хоосон</span>
                    </li>
                  );
                }
                const sourceText =
                  rec.sourceType === 'spotify'
                    ? rec.spotifyUrl || 'Spotify'
                    : rec.sourceType === 'mp3'
                      ? `${rec.mp3FileName}${
                          rec.mp3FileSize ? ` (${formatBytes(rec.mp3FileSize)})` : ''
                        }`
                      : 'Демо';
                return (
                  <li key={i} className="flex items-start gap-2.5 leading-snug break-words">
                    <span className="font-bold tabular-nums text-[#912822] w-6 shrink-0">
                      {String(rec.slotIndex).padStart(2, '0')}.
                    </span>
                    <span className="h-7 w-7 rounded-full overflow-hidden border border-black/15 shrink-0 mt-0.5">
                      <AssignedDiscArtwork song={song} uploadedCoverUrl={uploadedCoverUrl} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p>
                        <span className="font-semibold">{rec.title}</span>
                        <span className="text-[#525250]"> — {rec.artist}</span>
                      </p>
                      <p className="text-[11px] text-[#6B6B68] break-all">{sourceText}</p>
                      {(isSafeExternalUrl(rec.spotifyUrl) ||
                        isSafeExternalUrl(rec.youtubeUrl) ||
                        isSafeExternalUrl(rec.artworkUrl)) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] font-semibold">
                          {isSafeExternalUrl(rec.spotifyUrl) && (
                            <a
                              href={rec.spotifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#168A3E] hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Spotify</span>
                            </a>
                          )}
                          {isSafeExternalUrl(rec.youtubeUrl) && (
                            <a
                              href={rec.youtubeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#C4302B] hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>YouTube</span>
                            </a>
                          )}
                          {isSafeExternalUrl(rec.artworkUrl) && (
                            <a
                              href={rec.artworkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#912822] hover:underline"
                            >
                              <Download className="h-3 w-3" />
                              <span>Зураг татах</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Download helpers for admin / customer */}
            <div className="pt-2.5 border-t border-black/10 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/18 bg-white hover:border-[#141413] px-3.5 py-2 text-xs font-bold text-[#141413] transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Download song list (CSV)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/18 bg-white hover:border-[#141413] px-3.5 py-2 text-xs font-bold text-[#141413] transition-colors cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5 shrink-0" />
                <span>JSON татах</span>
              </button>
            </div>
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
              Захиалга амжилттай илгээгдлээ. Та доорх товчуудаар захиалгын хураангуй, дууны жагсаалт болон зургуудын холбоосоо хадгалж авч болно.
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
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
              >
                <FileJson className="h-4 w-4" />
                <span>JSON</span>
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
