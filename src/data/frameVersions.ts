export type FrameVersionId = 'bluetooth' | 'rechargeable' | 'standard';
export type FrameMaterialId = 'vinyl' | 'gradient-acrylic';

export interface FrameVersionInfo {
  id: FrameVersionId;
  label: string;
  shortDesc: string;
  advantages: string[];
  howItWorks: string;
  note?: string;
}

export interface FrameMaterialInfo {
  id: FrameMaterialId;
  label: string;
  shortLabel: string;
  addonPrice: number;
  addonLabel: string;
}

export const FRAME_VERSIONS: FrameVersionInfo[] = [
  {
    id: 'bluetooth',
    label: 'Bluetooth-тэй',
    shortDesc: 'Утсандаа Bluetooth-ээр холбож хөгжмөө жаазнаас шууд тоглуулах боломжтой.',
    advantages: [
      'Дурын дуу + зураг захиалгаар хийлгэнэ (Винил эсвэл Градиент акрил дискний загвар)',
      'Том пянз эргэж, дулаан арын гэрэл асна',
      'Композит хавтан жааз — ширээний тавцан, зочны өрөө, унтлагын болон хүүхдийн өрөөнд зохимжтой',
      'Хосууд, дотнын найзууд, багшдаа өгөх онцгой бэлэг',
    ],
    howItWorks:
      'Утсаа Bluetooth-ээр холбон дуугаа тоглуулахад гол винил эргэлдэж, арын гэрэл зөөлөн асна. Жижиг диск бүрд өөрийн дуртай дуугаа тус тусад нь оноож хадгална.',
    note: 'Bluetooth хувилбар нь 9 / босоо 9 / 12 / 16 дисктэй сонголтоор гарна. Бэлэн бүтээгдэхүүн илгээгдэнэ, захиалгаар өөрчлөх боломжтой.',
  },
  {
    id: 'rechargeable',
    label: 'Цэнэглэдэг гэрэлтэй',
    shortDesc: 'Залгуурт байнга залгалгүй цэнэглээд хүссэн газраа тавих эргэдэг гэрэлтэй хувилбар.',
    advantages: [
      'Дурын дуу + зураг захиалгаар хийлгэнэ (Винил эсвэл Градиент акрил дискний загвар)',
      'Цэнэглээд ширээний тавцан, тавиур, зочны болон унтлагын өрөөнд чөлөөтэй байрлуулна',
      'Том пянз эргэж, дулаан арын гэрэл асна',
      'Композит хавтан жааз — хосууд, дотнын найзууд, багшдаа бэлэглэхэд төгс',
    ],
    howItWorks:
      'Батерейгаа цэнэглээд гэрлийг асаахад том пянз эргэн, дулаан гэрэл жаазны ард асна. Жижиг диск бүрд дуугаа оноосон тул утсаа хүргээд шууд сонсож болно.',
    note: 'Бэлэн бүтээгдэхүүн илгээгдэнэ, захиалгаар өөрчлөх боломжтой.',
  },
  {
    id: 'standard',
    label: 'Энгийн эргэдэг гэрэлтэй',
    shortDesc: 'Өдөр тутмын хэрэглээнд зориулсан сонгодог эргэдэг пянз + дулаан арын гэрэлтэй загвар.',
    advantages: [
      'Дурын дуу + зураг захиалгаар хийлгэнэ (Винил эсвэл Градиент акрил дискний загвар)',
      'Том пянз нь эргэж, арын гэрэл нь зөөлөн асна',
      'Композит хавтан жааз — ширээний тавцан, зочны өрөө, унтлагын өрөө, хүүхдийн өрөөнд тохирно',
      'Хосууд, дотнын найзууд, багшдаа өгөх дурсгалт бэлэг',
    ],
    howItWorks:
      'Жаазны гэрлийг асаахад цэнхэр шошготой том пянз эргэлдэж, дулаан арын гэрэл орчныг чимнэ. Жижиг NFC диск бүрд тус тусдаа дуу оноосноор утсаа ойртуулаад шууд тоглуулна.',
    note: '6, 9, 12, 16 дисктэй бүх төрлөөр захиалгаар хийгдэнэ. Бэлэн бүтээгдэхүүн илгээгдэнэ.',
  },
];

export const FRAME_MATERIALS: FrameMaterialInfo[] = [
  {
    id: 'vinyl',
    label: 'Винил диск хувилбар',
    shortLabel: 'Винил диск',
    addonPrice: 0,
    addonLabel: 'Үндсэн (+0₮)',
  },
  {
    id: 'gradient-acrylic',
    label: 'Градиент акрил (дискний загвар)',
    shortLabel: 'Градиент акрил',
    addonPrice: 11000,
    addonLabel: '+11,000₮',
  },
];

const BASE_PRICE_BY_DISCS: Record<6 | 9 | 12 | 16, number> = {
  6: 169000,
  9: 170000,
  12: 203000,
  16: 208000,
};

const BLUETOOTH_PRICE_BY_DISCS: Partial<Record<6 | 9 | 12 | 16, number>> = {
  9: 176000,
  12: 208000,
  16: 213000,
};

export function formatMntPrice(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')}₮`;
}

export function isBluetoothAvailable(discCount: 6 | 9 | 12 | 16): boolean {
  return typeof BLUETOOTH_PRICE_BY_DISCS[discCount] === 'number';
}

export function getVersionInfo(versionId: FrameVersionId): FrameVersionInfo {
  return FRAME_VERSIONS.find((v) => v.id === versionId) || FRAME_VERSIONS[2];
}

export function getMaterialInfo(materialId: FrameMaterialId): FrameMaterialInfo {
  return FRAME_MATERIALS.find((m) => m.id === materialId) || FRAME_MATERIALS[0];
}

export interface PriceBreakdown {
  basePrice: number;
  materialAddon: number;
  totalPrice: number;
  effectiveVersionId: FrameVersionId;
  bluetoothUnavailable: boolean;
}

export function calculateFramePrice(
  discCount: 6 | 9 | 12 | 16,
  versionId: FrameVersionId,
  materialId: FrameMaterialId
): PriceBreakdown {
  const bluetoothUnavailable = versionId === 'bluetooth' && !isBluetoothAvailable(discCount);
  const effectiveVersionId: FrameVersionId = bluetoothUnavailable ? 'standard' : versionId;
  const basePrice =
    effectiveVersionId === 'bluetooth'
      ? BLUETOOTH_PRICE_BY_DISCS[discCount] ?? BASE_PRICE_BY_DISCS[discCount]
      : BASE_PRICE_BY_DISCS[discCount];
  const materialAddon = getMaterialInfo(materialId).addonPrice;
  return {
    basePrice,
    materialAddon,
    totalPrice: basePrice + materialAddon,
    effectiveVersionId,
    bluetoothUnavailable,
  };
}
