import React from 'react';
import { motion } from 'framer-motion';
import { ProductGuideCards } from './ProductGuideCards';

interface ExplanationItem {
  num: string;
  title: string;
  body: string;
}

const EXPLANATION_ITEMS: ExplanationItem[] = [
  {
    num: '01',
    title: 'Дискүүд (6 / 9 / 12 / 16)',
    body: '6, 9, 12 эсвэл 16 жижиг дисктэй хувилбаруудаас сонгож болно. Жижиг диск бүрд нэг дуу оноогдох бөгөөд голд нь эргэдэг том пянз байрлана.',
  },
  {
    num: '02',
    title: 'NFC тоглуулалт',
    body: 'Утасныхаа NFC-г дискэнд ойртуулахад тухайн дискний оноосон дуу нээгдэж тоглогдоно. Нэмэлт апп суулгах шаардлагагүй; NFC дэмждэг ухаалаг утас хэрэгтэй.',
  },
  {
    num: '03',
    title: 'Захиалгат дуу + зураг',
    body: 'Диск бүрд өөрийн сонгосон дуу болон зургийг (цомгийн ковер эсвэл хувийн зураг) захиалгаар хийлгэж болно. Дискний загвараа Винил эсвэл Градиент акрил дискээс сонгоно.',
  },
  {
    num: '04',
    title: 'Арын дэвсгэр (backing design)',
    body: 'Жаазны доторх дэвсгэр хэсгийг өөрийн дуртай зураг, өнгө эсвэл градиентаар сольж урьдчилан харах боломжтой. Энэ нь доторх харагдах чимэглэлийн дэвсгэр бөгөөд жаазны гаднах физик арын хавтан нь шаргал бор өнгийн композит хавтан байна.',
  },
];

const VERSION_EXPLANATIONS = [
  {
    name: 'Bluetooth-тэй',
    desc: 'Утсандаа Bluetooth-ээр холбож хөгжмөө жаазнаас шууд тоглуулах боломжтой; гол пянз эргэлдэж, дулаан арын гэрэл асна.',
    availability: '9 / 12 / 16 дисктэй сонголтоор (6 дисктэйд Bluetooth байхгүй)',
  },
  {
    name: 'Цэнэглэдэг гэрэлтэй',
    desc: 'Цэнэглээд залгуурт байнга залгалгүй ширээний тавцан, тавиур зэрэг хүссэн газраа тавьж ашиглах эргэдэг гэрэлтэй загвар.',
    availability: '6 / 9 / 12 / 16 дисктэй хувилбаруудад боломжтой',
  },
  {
    name: 'Энгийн эргэдэг гэрэлтэй',
    desc: 'Өдөр тутмын хэрэглээнд зориулсан, том пянз эргэлдэж дулаан арын гэрэл асдаг сонгодог загвар.',
    availability: '6 / 9 / 12 / 16 дисктэй бүх төрлөөр гарна',
  },
];

const TECH_SPECS: Array<{ label: string; value: string }> = [
  { label: 'Жаазны материал', value: 'Композит хавтан' },
  { label: 'Арын хавтан', value: 'Шаргал бор өнгийн композит хавтан' },
  { label: 'Жижиг хэмжээ (6 ба 9 дисктэй)', value: '33 × 24 × 5 см' },
  { label: 'Том хэмжээ (12 ба 16 дисктэй)', value: '34 × 44 × 5 см' },
  { label: 'Дискний сонголт', value: '6 / 9 / 12 / 16 жижиг NFC диск + 1 том гол пянз' },
  { label: 'Дискний загвар', value: 'Винил диск / градиент дискүүд акрил дээр хэвлэгдсэн' },
  { label: 'Цэнэглэдэг загвар', value: 'USB-C / Type-C цэнэглэлт (~20 цаг тоглох чадвартай)' },
];

export const ProductSpecsSection = React.memo(function ProductSpecsSection() {
  return (
    <section
      id="specs"
      aria-labelledby="specs-heading"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 920px' }}
      className="w-full bg-transparent text-[var(--ink)] py-12 sm:py-20 overflow-x-clip font-sans transition-colors duration-700"
    >
      <div className="w-full max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2.5"
        >
          <p className="text-xs font-semibold text-[var(--accent-price)] transition-colors duration-700">
            Үзүүлэлт ба бүтэц
          </p>
          <h2
            id="specs-heading"
            className="font-display font-bold text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.08] text-[var(--ink)] text-balance transition-colors duration-700"
          >
            Бүтээгдэхүүний тайлбар ба техникийн үзүүлэлт
          </h2>
          <p className="text-sm sm:text-base text-[var(--ink-soft)] leading-relaxed max-w-[66ch] transition-colors duration-700">
            Захиалгаар өөрчлөх боломжтой, эргэдэг, гэрэлтдэг пянзны жааз — олон төрлийн загвартай, романтик бэлгэнд тохиромжтой. Композит хавтан жаазны хийц, хэмжээ, NFC хэрэглээ болон хувилбаруудын товч бөгөөд тодорхой тайлбар.
          </p>
        </motion.div>

        {/* 7-card illustrated Mongolian explanation & usage guide */}
        <ProductGuideCards />

        {/* 1-4: Clear explanation cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {EXPLANATION_ITEMS.map((item) => (
            <article
              key={item.num}
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
                boxShadow: 'var(--card-shadow)',
              }}
              className="rounded-2xl border p-5 sm:p-6 space-y-2.5 transition-colors duration-700"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-[var(--accent-price)] tabular-nums">
                  {item.num}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[var(--ink)] leading-snug">
                  {item.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{item.body}</p>
            </article>
          ))}
        </div>

        {/* 5: Functional versions explanation */}
        <div
          style={{
            backgroundColor: 'var(--glass)',
            borderColor: 'var(--glass-border)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="rounded-[24px] border p-5 sm:p-7 space-y-4 transition-colors duration-700"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-price)] tabular-nums">
              05
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-[var(--ink)]">
              Хувилбаруудын тайлбар
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {VERSION_EXPLANATIONS.map((ver) => (
              <div
                key={ver.name}
                style={{ borderColor: 'var(--divider)' }}
                className="pt-3.5 md:pt-0 md:border-t-0 border-t md:border-l md:first:border-l-0 md:pl-4 md:first:pl-0 space-y-1.5"
              >
                <p className="text-sm sm:text-[15px] font-bold text-[var(--ink)]">{ver.name}</p>
                <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-soft)]">
                  {ver.desc}
                </p>
                <p className="text-[11.5px] font-semibold text-[var(--ink-muted)] pt-0.5">
                  {ver.availability}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 6: Clean Technical Specifications Table */}
        <div
          style={{
            backgroundColor: 'var(--glass)',
            borderColor: 'var(--glass-border)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="rounded-[24px] border overflow-hidden transition-colors duration-700"
        >
          <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-[var(--divider)] flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-price)] tabular-nums">
              06
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-[var(--ink)]">
              Техникийн үзүүлэлт
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <tbody>
                {TECH_SPECS.map((row, idx) => (
                  <tr
                    key={row.label}
                    className={
                      idx < TECH_SPECS.length - 1 ? 'border-b border-[var(--divider)]' : undefined
                    }
                  >
                    <th
                      scope="row"
                      className="py-3.5 px-5 sm:px-7 text-xs sm:text-sm font-semibold text-[var(--ink-muted)] align-top w-[46%] sm:w-[40%]"
                    >
                      {row.label}
                    </th>
                    <td className="py-3.5 px-5 sm:px-7 text-xs sm:text-sm font-bold text-[var(--ink)] align-top tabular-nums">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
});
