import React from 'react';
import { motion } from 'framer-motion';
import { FRAME_PRODUCTS } from '../data/catalog';
import siteFreshR01 from '../assets/images/site_fresh_r01.jpg';
import siteFreshR02 from '../assets/images/site_fresh_r02.jpg';
import siteFreshR03 from '../assets/images/site_fresh_r03.jpg';
import siteFreshR04 from '../assets/images/site_fresh_r04.jpg';
import siteFreshR05 from '../assets/images/site_fresh_r05.jpg';
import siteFreshR06 from '../assets/images/site_fresh_r06.jpg';
import siteFreshR07 from '../assets/images/site_fresh_r07.jpg';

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
      'Өөрийн дуртай дууны тоонд тааруулан 6, 9 (босоо / хэвтээ / шинэ), 12 эсвэл 16 дисктэй загвараас сонгоно. Бүгд эргэдэг гэрэлтэй, композит хавтан жаазтай.',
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
    imageUrl: siteFreshR01,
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
    imageUrl: siteFreshR02,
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
    imageUrl: siteFreshR03,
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
    imageUrl: siteFreshR04,
    alt: 'USB-C кабелиар цэнэглэж буй композит хавтан винил дууны жааз',
  },
  {
    id: 'bluetooth',
    num: '06',
    badge: '9 / 12 / 16 төрөлд',
    title: 'Bluetooth-тэй загвар',
    description:
      'Утастайгаа Bluetooth-ээр холбож хөгжмөө жаазнаас шууд тоглуулна. 9, 12, 16 дисктэй загварууд дээр Bluetooth сонголттой гарна.',
    mediaType: 'image',
    imageUrl: siteFreshR05,
    alt: 'Зочны өрөөний тавиур дээрх Bluetooth винил дууны жааз',
  },
  {
    id: 'material',
    num: '07',
    badge: 'Дискний 2 загвар',
    title: 'Винил болон Градиент акрил диск',
    description:
      'Дискээ сонгодог хар ховилтой винил пянз эсвэл гэрэл зөөлөн нэвтрүүлдэг өнгөлөг градиент акрил дискний загвараар өрөөнийхөө хэв маягт тохируулан сонгоно.',
    mediaType: 'image',
    imageUrl: siteFreshR06,
    alt: 'Хар винил болон градиент акрил дискний хоёр загварын харьцуулсан зураг',
  },
  {
    id: 'backing',
    num: '08',
    badge: 'Өнгөөр солино',
    title: 'Солигддог арын дэвсгэр зураг',
    description:
      'Жаазны доторх дэвсгэр хэсгийг өөрийн дуртай зураг эсвэл зөөлөн өнгө, градиент дэвсгэрээр сольж урьдчилан хараад захиалах боломжтой. Физик арын хавтан нь шаргал бор өнгийн композит хавтан.',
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
    imageUrl: siteFreshR07,
    alt: 'Дулаан гэрэлтэй, том пянз болон 6 жижиг дисктэй бэлгийн жаазны урд өнцгөөс авсан зураг',
  },
];

function TypesCollage() {
  return (
    <div
      style={{ backgroundColor: 'var(--media-tint)' }}
      className="grid grid-cols-2 gap-2.5 p-3 sm:p-4 w-full h-full"
    >
      {FRAME_PRODUCTS.map((frame) => (
        <div
          key={frame.id}
          style={{
            backgroundColor: 'var(--glass)',
            borderColor: 'var(--glass-border)',
          }}
          className="relative rounded-xl border overflow-hidden shadow-sm flex flex-col justify-between"
        >
          <img
            src={frame.imageUrl}
            alt={frame.name}
            width={400}
            height={300}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#141413]/82 text-[#F2EFE9] px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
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
      label: 'Ногоон пастел',
      bg: 'linear-gradient(135deg, #E8EFE9 0%, #D4E2D6 100%)',
    },
    {
      label: 'Нар жаргах',
      bg: 'linear-gradient(135deg, #F9E5D8 0%, #F1C9BA 50%, #D9E2EC 100%)',
    },
  ];
  return (
    <div
      style={{ backgroundColor: 'var(--media-tint)' }}
      className="w-full h-full min-h-[240px] sm:min-h-[280px] p-4 sm:p-6 flex items-center justify-center"
    >
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 w-full max-w-[440px]">
        {swatches.map((sw, idx) => (
          <div
            key={sw.label}
            className={`aspect-[3/4] rounded-xl border-[5px] sm:border-[6px] border-[#1B1B1D] shadow-md overflow-hidden flex flex-col items-center justify-center gap-2 transition-transform duration-500 group-hover:scale-[1.03] ${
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
              <span className="w-[42%] h-[42%] rounded-full bg-[#2467B5] flex items-center justify-center">
                <span className="w-[22%] h-[22%] rounded-full bg-[#121214]" />
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 w-[46%]">
              <span className="aspect-square rounded-full bg-[#D8D8D6] border border-black/20" />
              <span className="aspect-square rounded-full bg-[#D8D8D6] border border-black/20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const ProductDetailsSection = React.memo(function ProductDetailsSection() {
  return (
    <section
      id="details"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 3200px' }}
      className="w-full bg-transparent text-[var(--ink)] py-12 sm:py-20 overflow-x-clip font-sans transition-colors duration-700"
    >
      <div className="w-full max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        {/* Editorial Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2.5"
        >
          <p className="text-xs font-semibold text-[var(--accent-price)] transition-colors duration-700">
            Бүтээгдэхүүний дэлгэрэнгүй
          </p>
          <h2 className="font-display font-bold text-[clamp(2rem,4.5vw,3rem)] leading-[1.06] text-[var(--ink)] text-balance transition-colors duration-700">
            Дэлгэрэнгүй мэдээлэл
          </h2>
          <p className="text-sm sm:text-base text-[var(--ink-soft)] leading-relaxed max-w-[60ch] transition-colors duration-700">
            Эргэдэг дулаан гэрэлтэй, NFC технологи бүхий композит хавтан винил дууны жаазны онцлог бүрийг нэг бүрчлэн танилцуулж байна.
          </p>
        </motion.div>

        {/* Large Alternating Feature Showcase Cards with Staggered Scroll Reveal */}
        <div className="space-y-7 sm:space-y-10">
          {FEATURE_CARDS.map((card, index) => {
            const isReversed = index % 2 === 1;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.16 }}
                transition={{
                  duration: 0.62,
                  delay: 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  backgroundColor: 'var(--glass)',
                  borderColor: 'var(--glass-border)',
                  boxShadow: 'var(--card-shadow)',
                  contentVisibility: 'auto',
                  containIntrinsicSize: '0 380px',
                }}
                className="group rounded-[24px] border transition-colors duration-700 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                {/* Media Column */}
                <div
                  style={{ backgroundColor: 'var(--media-tint)' }}
                  className={`relative overflow-hidden lg:col-span-6 aspect-[4/3] lg:aspect-auto lg:min-h-[320px] ${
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
                      width={640}
                      height={480}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-700 ease-out ${
                        card.imageClassName || 'group-hover:scale-[1.04]'
                      }`}
                    />
                  )}
                </div>

                {/* Content Column */}
                <div
                  className={`lg:col-span-6 p-6 sm:p-8 lg:p-11 flex flex-col justify-center space-y-3.5 ${
                    isReversed ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--ink-muted)] transition-colors duration-700">
                    <span className="font-mono font-semibold text-[var(--accent-price)] tabular-nums">
                      {card.num}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{card.badge}</span>
                  </div>

                  <h3 className="font-display font-bold text-[clamp(1.45rem,2.6vw,2rem)] leading-[1.14] text-[var(--ink)] text-balance transition-colors duration-700">
                    {card.title}
                  </h3>

                  <p className="text-sm sm:text-[15.5px] leading-[1.68] text-[var(--ink-soft)] max-w-[46ch] transition-colors duration-700">
                    {card.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Clean single closing note */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          style={{
            backgroundColor: 'var(--glass-strong)',
            borderColor: 'var(--glass-border)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="rounded-2xl border text-[var(--ink)] px-6 py-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors duration-700"
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[var(--accent-price)]">Захиалгын тэмдэглэл</p>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-soft)]">
              Бэлэн бүтээгдэхүүн илгээгдэх ба дуу, зураг, арын дэвсгэрийг захиалгаар өөрчлөх боломжтой.
            </p>
          </div>
          <a
            href="#product"
            className="inline-flex items-center justify-center rounded-full bg-[#912822] hover:bg-[#a9322b] text-white px-6 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            Загвар сонгох
          </a>
        </motion.div>
      </div>
    </section>
  );
});
