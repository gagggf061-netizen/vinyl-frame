import React from 'react';
import { motion } from 'framer-motion';
import guidePowerBack from '../assets/images/guide_ref_power_back_1798457539442.jpg';
import guidePlayDisc from '../assets/images/guide_ref_play_disc_1798457540433.jpg';
import guideVolumeBack from '../assets/images/guide_ref_volume_back_1798457542139.jpg';
import guideUsbComputer from '../assets/images/guide_ref_usb_computer_1798457542138.jpg';
import guideUsbcCharge from '../assets/images/guide_ref_usbc_charge_1798457543179.jpg';
import guideCustomGift from '../assets/images/guide_ref_custom_gift_1798457546178.jpg';
import guideNotesCloseup from '../assets/images/guide_ref_notes_closeup_1798457745917.jpg';

interface GuideCardItem {
  num: string;
  label: string;
  title: string;
  body: string;
  points: string[];
  image: string;
  imageAlt: string;
  legend?: string[];
}

const GUIDE_CARDS: GuideCardItem[] = [
  {
    num: '01',
    label: 'Асаах / Унтраах',
    title: 'Ар талын товчоор 3 секунд дарж асаана',
    body: 'Хар өнгийн композит арын хавтан дээр тулгуур, асаах товч болон цэнэглэх оролт байрлана. Асаах товчийг 3 секунд орчим удаан дарж асаах буюу унтраана.',
    points: [
      'Тогтвортой эвхэгддэг арын тулгууртай',
      '3 секунд удаан дарж асааж, унтраана',
      'Цэнэглэх оролт ар талд, товчны хажууд байрлана',
    ],
    image: guidePowerBack,
    imageAlt: 'Тэгш өнцөгт хар композит жаазны ар тал, тулгуур, асаах товч ба цэнэглэх оролт',
  },
  {
    num: '02',
    label: 'Дуу тоглуулах',
    title: 'Жижиг дискээ том пянзны мэдрэгч дээр тавина',
    body: 'Сонгосон жижиг дискээ том пянзны голын мэдрэгч дээр тавихад доторх дулаан гэрэл асч, том пянз эргэлдэн дуу тоглогдож эхэлнэ.',
    points: [
      'Утас болон нэмэлт апп шаардахгүй',
      'Дулаан гэрэл автоматаар асна',
      'Том пянз эргэлдэж уур амьсгал бүрдүүлнэ',
    ],
    image: guidePlayDisc,
    imageAlt: 'Жижиг дискийг том пянзны голын мэдрэгч дээр тавьж дулаан гэрэлтэй тоглуулж буй байдал',
  },
  {
    num: '03',
    label: 'Дууны хэмжээ',
    title: 'Арын дууны товчлуураар хялбар тохируулна',
    body: 'Жаазны хар өнгийн композит арын хавтан дээр, тулгуурын хажууд байрлах дууны товчлуураар дууны хэмжээгээ өрөөний уур амьсгалд тохируулна.',
    points: [
      'Ар талын тулгуурын хажууд байрлана',
      'Урд хэсгийн цэвэрхэн төрхийг эвдэхгүй',
      'Гар хүрэхэд хялбар, товч тохируулгатай',
    ],
    image: guideVolumeBack,
    imageAlt: 'Тэгш өнцөгт хар композит жаазны ар талын дууны хэмжээ тохируулах товчлуур',
  },
  {
    num: '04',
    label: 'Дуу солих',
    title: 'Дата кабелиар компьютерт холбож MP3 солино',
    body: 'Жаазыг дата кабелиар компьютерт холбоход USB диск шиг нээгдэнэ. Хуучин MP3 файлаа устгаад шинэ дуугаа хуулж дуртай үедээ солих боломжтой.',
    points: [
      'Нэмэлт программ суулгах шаардлагагүй',
      'USB диск шиг хавтас болж нээгдэнэ',
      'Хуучин MP3 дууг устгаж шинэ MP3 хуулна',
    ],
    image: guideUsbComputer,
    imageAlt: 'Тэгш өнцөгт 6 дисктэй пянзан жаазыг USB-C дата кабелиар зөөврийн компьютерт холбосон байдал',
  },
  {
    num: '05',
    label: 'Цэнэглэлт',
    title: 'USB-C / Type-C кабелиар цэнэглээд ~20 цаг тоглуулна',
    body: 'Түгээмэл USB-C (Type-C) кабелиар цэнэглэнэ. Нэг цэнэглэлтээр ойролцоогоор 20 цаг тоглох чадвартай бөгөөд гэрэл бүдгэрэх эсвэл дуу гацах нь цэнэг багассаны шинж юм.',
    points: [
      'USB-C / Type-C цэнэглэх оролттой',
      'Ойролцоогоор 20 цаг тоглох чадвартай',
      'Гэрэл бүдгэрэх, дуу гацах нь цэнэг багассаны шинж',
    ],
    image: guideUsbcCharge,
    imageAlt: 'Хар композит жаазны ар талын оролтод USB-C Type-C цэнэглэх кабель залгасан байдал',
  },
  {
    num: '06',
    label: 'Захиалгат хийц',
    title: 'Дурын дуу + зурагтай, градиент акрил дисктэй бэлэг',
    body: 'Дурын дуу болон зургаа захиалгаар хийлгэнэ. Утас шаардахгүйгээр бүтэн дуу тоглох, дулаан гэрлийн туузтай, градиент акрил хэвлэлттэй диск зэрэг олон загварын сонголттой тул романтик бэлгэнд тохиромжтой.',
    points: [
      'Бүтэн дуу тоглоно, утас шаардахгүй',
      'Винил болон градиент акрил хэвлэлттэй дискний сонголт',
      'Дулаан гэрлийн туузтай, бэлгэнд тохиромжтой олон загвар',
    ],
    image: guideCustomGift,
    imageAlt: 'Дулаан гэрэлтэй, градиент акрил хэвлэлттэй 6 жижиг диск болон том пянзтай бэлгийн жааз',
  },
  {
    num: '07',
    label: 'Анхааруулга',
    title: 'Захиалга өгөхөөс өмнө анхаарах зүйлс',
    body: 'Энэ нь таны сонголтоор тусгайлан үйлдвэрлэгддэг захиалгат бүтээгдэхүүн тул доорх техникийн онцлогуудыг урьдчилан мэдэж байхыг зөвлөж байна.',
    points: [
      'Арын дэвсгэр зургийн 1–2-р эгнээний ХОЁР ДАХЬ зураг дискнүүдээр дарагдаж харагдахгүй тул чухал зургаа тэнд бүү байрлуулаарай',
      'Дискний ард харагдах жижиг соронзны сүүдэр цэгүүд нь согог биш, хэвийн бүтэц юм',
      'Илгээсэн зургийг тэр чигээр нь хэвлэдэг тул тамга (watermark) томорч харагдах магадлалтай',
      'Захиалгаар хийгддэг бүтээгдэхүүн',
    ],
    image: guideNotesCloseup,
    imageAlt:
      'Тэгш өнцөгт 9 дисктэй хар композит жаазны арын дэвсгэр зураг дискнүүдээр дарагдах байдал ба соронзны жижиг сүүдэр цэгүүдийн ойрын зураг',
    legend: [
      '1–2-р эгнээний хоёр дахь зураг дискэнд дарагдана',
      'Соронзны жижиг сүүдэр цэг (согог биш)',
    ],
  },
];

export const ProductGuideCards = React.memo(function ProductGuideCards() {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[var(--accent-price)] transition-colors duration-700">
            Ашиглах заавар
          </p>
          <h3 className="font-display font-bold text-[clamp(1.35rem,3vw,1.9rem)] leading-tight text-[var(--ink)] transition-colors duration-700">
            7 алхмын дэлгэрэнгүй тайлбар
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-[46ch] transition-colors duration-700">
          Захиалгаар өөрчлөх боломжтой, эргэдэг, гэрэлтдэг пянзны жааз — олон төрлийн загвартай, романтик бэлгэнд тохиромжтой.
        </p>
      </div>

      <div className="space-y-4 sm:space-y-5">
        {GUIDE_CARDS.map((card, index) => {
          const isReversed = index % 2 === 1;
          return (
            <motion.article
              key={card.num}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              style={{
                backgroundColor: 'var(--glass)',
                borderColor: 'var(--glass-border)',
                boxShadow: 'var(--card-shadow)',
              }}
              className="rounded-[24px] border p-4 sm:p-5 lg:p-6 transition-colors duration-700"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-center">
                <div
                  className={
                    isReversed ? 'md:col-span-6 md:order-2' : 'md:col-span-6 md:order-1'
                  }
                >
                  <div
                    style={{ borderColor: 'var(--divider)' }}
                    className="overflow-hidden rounded-[18px] border bg-black/20"
                  >
                    <img
                      src={card.image}
                      alt={card.imageAlt}
                      width={1200}
                      height={900}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full h-auto object-cover block"
                    />
                  </div>
                  {card.legend && card.legend.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11.5px] font-medium text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full bg-[var(--accent-price)]"
                          aria-hidden="true"
                        />
                        {card.legend[0]}
                      </span>
                      {card.legend[1] && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full bg-[var(--ink-muted)] opacity-75"
                            aria-hidden="true"
                          />
                          {card.legend[1]}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div
                  className={
                    isReversed
                      ? 'md:col-span-6 md:order-1 space-y-3 sm:space-y-3.5 px-1 sm:px-2'
                      : 'md:col-span-6 md:order-2 space-y-3 sm:space-y-3.5 px-1 sm:px-2'
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[var(--accent-price)] tabular-nums">
                      {card.num}
                    </span>
                    <span
                      style={{ backgroundColor: 'var(--divider)' }}
                      className="h-3.5 w-px"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {card.label}
                    </span>
                  </div>

                  <h4 className="font-display font-bold text-lg sm:text-[1.35rem] leading-snug text-[var(--ink)] text-balance">
                    {card.title}
                  </h4>

                  <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-soft)]">
                    {card.body}
                  </p>

                  <ul
                    style={{ borderColor: 'var(--divider)' }}
                    className="space-y-2 pt-3 border-t"
                  >
                    {card.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-xs sm:text-sm leading-snug text-[var(--ink-soft)]"
                      >
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-price)]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
});
