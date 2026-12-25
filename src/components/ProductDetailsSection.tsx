import { motion } from 'framer-motion';
import { FRAME_PRODUCTS } from '../data/catalog';

interface FeatureCard {
  id: string;
  num: string;
  badge: string;
  title: string;
  description: string;
  mediaType: 'collage' | 'image' | 'backing';
  imageUrl?: string;
  imageClassName?: string;
  alt: string;
}

const FEATURE_CARDS: FeatureCard[] = [
  {
    id: 'types',
    num: '01',
    badge: '4 үндсэн хэмжээ',
    title: '6, 9, 12, 16 дисктэй төрлүүд',
    description:
      'Өөрийн дуртай дууны тоонд тааруулан 6, 9 (босоо / хэвтээ / шинэ), 12 эсвэл 16 дисктэй загвараас сонгоно. Бүгд эргэдэг гэрэлтэй, модон дөрвөлжин жаазтай.',
    mediaType: 'collage',
    alt: '6, 9, 12, 16 дисктэй винил дууны жаазны төрлүүд',
  },
  {
    id: 'custom',
    num: '02',
    badge: 'Захиалгаар хийнэ',
    title: 'Дурын дуу болон өөрийн зураг',
    description:
      'Жижиг диск бүрд өөр өөр дуу, дуртай цомгийн ковер эсвэл хувийн зургаа байрлуулж захиалгаар хийлгэнэ. Бэлэн бүтээгдэхүүн илгээгдэх ба хүссэнээр өөрчлөх боломжтой.',
    mediaType: 'image',
    imageUrl: '/assets/aistudio/frame-blue-6discs-tight_45a59c6f.jpg',
    imageClassName: 'object-[78%_50%] scale-[1.18] group-hover:scale-[1.23]',
    alt: 'Өөрийн зураг болон дуу оноосон жижиг винил дискнүүдийн ойрын зураг',
  },
  {
    id: 'nfc',
    num: '03',
    badge: 'Нэг хүрэлт',
    title: 'NFC хүрэлтээр дуу шууд тоглоно',
    description:
      'Гар утсаа жаазны жижиг дискэнд ойртуулахад л оноосон дуу тань шууд нээгдэж тоглоно. Нэмэлт апп суулгах шаардлагагүй.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/nfc_phone_tap_1798180990262.jpg',
    alt: 'Ухаалаг утсаа NFC винил дискэнд хүргэн дуу тоглуулж буй байдал',
  },
  {
    id: 'backlight',
    num: '04',
    badge: 'Дулаан гэрэлтүүлэг',
    title: 'Эргэдэг пянз ба арын гэрэл',
    description:
      'Том винил пянз зөөлөн эргэлдэж, дулаан алтлаг арын гэрэл ханыг чимнэ. Зочны өрөө, унтлагын өрөө болон ширээний тавцанд оройн тав тухтай уур амьсгал бүрдүүлнэ.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/backlight_dark_room_1798180987357.jpg',
    alt: 'Харанхуй өрөөнд дулаан арын гэрэлтэй асаж буй винил дууны жааз',
  },
  {
    id: 'rechargeable',
    num: '05',
    badge: 'Утасгүй байрлуулна',
    title: 'Цэнэглэдэг гэрэлтэй хувилбар',
    description:
      'USB-C кабелиар цэнэглээд залгуурт байнга залгалгүй тавиур, ширээний тавцан, хүссэн буландаа цэвэрхэн байрлуулах боломжтой.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/rechargeable_usb_frame_1798180990548.jpg',
    alt: 'USB-C кабелиар цэнэглэж буй модон винил дууны жааз',
  },
  {
    id: 'bluetooth',
    num: '06',
    badge: '9 / 12 / 16 төрөлд',
    title: 'Bluetooth-тэй загвар',
    description:
      'Утастайгаа Bluetooth-ээр холбож хөгжмөө жаазнаас шууд тоглуулна. 9, 12, 16 дисктэй загварууд дээр Bluetooth сонголттой гарна.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/bluetooth_speaker_frame_1798180991870.jpg',
    alt: 'Зочны өрөөний тавиур дээрх Bluetooth винил дууны жааз',
  },
  {
    id: 'material',
    num: '07',
    badge: 'Хоёр материал',
    title: 'Винил болон Градиент акрил',
    description:
      'Сонгодог хар ховилтой винил пянз эсвэл гэрэл зөөлөн нэвтрүүлдэг өнгөлөг градиент акрил хувилбараас өрөөнийхөө хэв маягт тохируулан сонгоно.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/vinyl_vs_acrylic_1798180993330.jpg',
    alt: 'Хар винил болон градиент акрил хоёр хувилбарын харьцуулсан зураг',
  },
  {
    id: 'backing',
    num: '08',
    badge: 'Өнгөөр солино',
    title: 'Солигддог арын дэвсгэр зураг',
    description:
      'Жаазны доторх цагаан хэсгийг өөрийн дуртай зураг эсвэл зөөлөн өнгө, градиент дэвсгэрээр сольж урьдчилан хараад захиалах боломжтой.',
    mediaType: 'backing',
    alt: 'Өөр өөр өнгө болон зурагтай арын дэвсгэр бүхий жаазны жишээ',
  },
  {
    id: 'gift',
    num: '09',
    badge: 'Дурсамж бэлэглэнэ',
    title: 'Онцгой мөч бүрт зориулсан бэлэг',
    description:
      'Хосуудын тэмдэглэлт өдөр, дотнын найз, багш болон гэр бүлийнхэндээ дурсамжтай дуутай хамт өгөх хамгийн үнэ цэнтэй бэлэг. Зочны, унтлагын болон хүүхдийн өрөөнд тохиромжтой.',
    mediaType: 'image',
    imageUrl: '/src/assets/images/gift_scene_frame_1798180993830.jpg',
    alt: 'Туузтай бэлгийн хайрцагны хажууд байрлуулсан винил дууны жааз',
  },
];

function TypesCollage() {
  return (
    <div className="grid grid-cols-2 gap-2.5 p-3 sm:p-4 bg-[#EBF3FF]/85 w-full h-full">
      {FRAME_PRODUCTS.map((frame) => (
        <div
          key={frame.id}
          className="relative rounded-2xl overflow-hidden bg-white shadow-sm flex flex-col justify-between"
        >
          <img
            src={frame.imageUrl}
            alt={frame.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#0F1E3A]/82 backdrop-blur-sm text-white px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
            {frame.discCount} диск
          </span>
        </div>
      ))}
    </div>
  );
}

function BackingShowcase() {
  const swatches = [
    {
      label: 'Цэвэр цагаан',
      bg: '#FFFFFF',
    },
    {
      label: 'Тэнгэр цэнхэр',
      bg: 'linear-gradient(135deg, #DBEAFE 0%, #BFDBFE 100%)',
    },
    {
      label: 'Нар жаргах',
      bg: 'linear-gradient(135deg, #F9E5D8 0%, #F1C9BA 50%, #D9E2EC 100%)',
    },
  ];
  return (
    <div className="w-full h-full min-h-[240px] sm:min-h-[280px] bg-[#EBF3FF]/85 p-4 sm:p-6 flex items-center justify-center">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 w-full max-w-[440px]">
        {swatches.map((sw, idx) => (
          <div
            key={sw.label}
            className={`aspect-[3/4] rounded-xl border-[5px] sm:border-[6px] border-[#0F1E3A] shadow-md overflow-hidden flex flex-col items-center justify-center gap-2 transition-transform duration-500 group-hover:scale-[1.03] ${
              idx === 1 ? '-translate-y-2' : ''
            }`}
            style={{ background: sw.bg }}
          >
            <div
              className="w-[54%] aspect-square rounded-full flex items-center justify-center shadow-sm"
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #121214 0px, #121214 2px, #2A2A2E 3px, #141416 4px)',
              }}
            >
              <span className="w-[42%] h-[42%] rounded-full bg-[#2563EB] flex items-center justify-center">
                <span className="w-[22%] h-[22%] rounded-full bg-[#121214]" />
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 w-[46%]">
              <span className="aspect-square rounded-full bg-[#CBD5E1] border border-black/15" />
              <span className="aspect-square rounded-full bg-[#CBD5E1] border border-black/15" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductDetailsSection() {
  return (
    <section
      id="details"
      className="relative z-10 w-full text-[#0F1E3A] py-14 sm:py-20 overflow-x-clip font-sans"
    >
      <div className="w-full max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2"
        >
          <p className="text-xs font-semibold text-[#2563EB]">Бүтээгдэхүүний дэлгэрэнгүй</p>
          <h2 className="font-display font-bold text-[clamp(2rem,4.5vw,3rem)] leading-[1.06] text-[#0F1E3A] text-balance">
            Дэлгэрэнгүй мэдээлэл
          </h2>
          <p className="text-sm sm:text-base text-[#475D82] leading-relaxed max-w-[60ch]">
            Эргэдэг дулаан гэрэлтэй, NFC технологи бүхий модон винил дууны жаазны онцлог бүрийг нэг бүрчлэн танилцуулж байна.
          </p>
        </motion.div>

        {/* Alternating Frosted Glass Feature Cards */}
        <div className="space-y-6 sm:space-y-8">
          {FEATURE_CARDS.map((card, index) => {
            const isReversed = index % 2 === 1;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.16 }}
                transition={{
                  duration: 0.6,
                  delay: 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -3 }}
                className="group glass-card rounded-[28px] hover:shadow-[0_24px_56px_rgba(37,99,235,0.16)] transition-shadow duration-300 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                {/* Media Column */}
                <div
                  className={`relative overflow-hidden bg-[#EBF3FF]/85 lg:col-span-6 aspect-[4/3] lg:aspect-auto lg:min-h-[310px] ${
                    isReversed ? 'lg:order-2' : 'lg:order-1'
                  }`}
                >
                  {card.mediaType === 'collage' ? (
                    <TypesCollage />
                  ) : card.mediaType === 'backing' ? (
                    <BackingShowcase />
                  ) : (
                    <img
                      src={card.imageUrl}
                      alt={card.alt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-700 ease-out will-change-transform ${
                        card.imageClassName || 'group-hover:scale-[1.04]'
                      }`}
                    />
                  )}
                </div>

                {/* Content Column */}
                <div
                  className={`lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-3 ${
                    isReversed ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#647AA0]">
                    <span className="font-mono font-bold text-[#2563EB] tabular-nums">
                      {card.num}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{card.badge}</span>
                  </div>

                  <h3 className="font-display font-bold text-[clamp(1.45rem,2.6vw,2rem)] leading-[1.14] text-[#0F1E3A] text-balance">
                    {card.title}
                  </h3>

                  <p className="text-sm sm:text-[15.5px] leading-[1.68] text-[#475D82] max-w-[46ch]">
                    {card.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Clean Glass Closing Callout */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-[28px] bg-[#0F1E3A] text-white px-6 py-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_20px_50px_rgba(15,30,58,0.22)]"
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#7DD3FC]">Захиалгын тэмдэглэл</p>
            <p className="text-sm sm:text-[15px] leading-relaxed text-white/92">
              Бэлэн бүтээгдэхүүн илгээгдэх ба дуу, зураг, арын дэвсгэрийг захиалгаар өөрчлөх боломжтой.
            </p>
          </div>
          <a
            href="#product"
            className="inline-flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#3B82F6] text-white px-6 py-2.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            Загвар сонгох
          </a>
        </motion.div>
      </div>
    </section>
  );
}
