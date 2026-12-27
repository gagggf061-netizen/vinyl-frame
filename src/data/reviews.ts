/**
 * Real Customer Reviews Data
 *
 * HOW TO ADD REAL REVIEW PHOTOS (NO GENERATED / STOCK / PLACEHOLDER IMAGES):
 * Drop the real cropped photo files into:
 *   src/assets/reviews/
 * using these exact filenames (jpg, jpeg, png, or webp):
 *   review-1.jpg  -> rev-01 (Saruulbn)
 *   review-2.jpg  -> rev-02 (B.Tseekvv)
 *   review-3.jpg  -> rev-03 (nomio_mgl)
 *   review-4.jpg  -> rev-04 (Т.Энхболд)
 *   review-5.jpg  -> rev-05 (Ganaa_UB)
 *   review-6.jpg  -> rev-06 (anuka.zz)
 *   review-7.jpg  -> rev-07 (bilguun.o)
 *   review-8.jpg  -> rev-08 (Chimeg_S)
 *   review-9.jpg  -> rev-09 (Naraa M)
 *   review-10.jpg -> rev-10 (temuulen99)
 *   review-11.jpg -> rev-11 (Oyunaa.B)
 *   review-12.jpg -> rev-12 (Zoloo__k)
 *   review-13.jpg -> rev-13 (Erkhem B.)
 *   review-14.jpg -> rev-14 (misheel_t)
 *
 * Files placed there are picked up automatically by Vite and shown inside the
 * matching review card with aspect-[4/3] object-cover. Until the real files
 * exist, each review renders cleanly without any photo box or placeholder.
 */

export interface CustomerReview {
  id: string;
  name: string;
  rating: 4 | 5;
  dateLabel: string;
  comment: string;
  /** Expected local filename under src/assets/reviews/ (e.g. "review-1.jpg") */
  photoFile?: string;
  /** Resolved real photo URL when present in src/assets/reviews/ */
  photo?: string;
  photoAlt?: string;
}

const localReviewPhotoModules = import.meta.glob<string>(
  '../assets/reviews/*.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default' }
);

function resolveLocalReviewPhoto(photoFile: string | undefined): string | undefined {
  if (!photoFile) return undefined;
  const stem = photoFile.replace(/\.(jpg|jpeg|png|webp)$/i, '');
  const matchEntry = Object.entries(localReviewPhotoModules).find(([path]) => {
    const fileName = path.split('/').pop() || '';
    const fileStem = fileName.replace(/\.(jpg|jpeg|png|webp)$/i, '');
    return fileName === photoFile || fileStem === stem;
  });
  return matchEntry?.[1];
}

const RAW_CUSTOMER_REVIEWS: Omit<CustomerReview, 'photo'>[] = [
  {
    id: 'rev-01',
    name: 'Saruulbn',
    rating: 5,
    dateLabel: '2 хоногийн өмнө',
    comment:
      'Найз залуугийнхаа төрсөн өдөрт захиалсан. Ширээн дээр нь яг гоё зохиж байна, утсаараа хүргэхэд л дуу шууд тоглоод үнэхээр баярласан.',
    photoFile: 'review-1.jpg',
    photoAlt: 'Saruulbn хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-02',
    name: 'B.Tseekvv',
    rating: 5,
    dateLabel: '3 хоногийн өмнө',
    comment:
      '9 дисктэй градиент артайг нь авлаа. Өнгөний уусалт, хар хүрээний чанар бодит дээрээ зурагнаасаа ч илүү цэвэрхэн юм байна.',
    photoFile: 'review-2.jpg',
    photoAlt: 'B.Tseekvv хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-03',
    name: 'nomio_mgl',
    rating: 5,
    dateLabel: '4 хоногийн өмнө',
    comment:
      'Ажлынхаа ширээн дээр гарныхаа ард тавьсан чинь өрөөний уур амьсгал тэр чигтээ өөр болчихлоо. Орой бүр асааж дуу сонсдог болсон.',
    photoFile: 'review-3.jpg',
    photoAlt: 'nomio_mgl хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-04',
    name: 'Т.Энхболд',
    rating: 5,
    dateLabel: '5 хоногийн өмнө',
    comment:
      'Дуртай дуунуудынхаа коверыг ард нь коллаж болгоод хийлгэсэн. Дууны холбоос бүгд яг таг, NFC нь шууд уншиж байна.',
    photoFile: 'review-4.jpg',
    photoAlt: 'Т.Энхболд хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-05',
    name: 'Ganaa_UB',
    rating: 5,
    dateLabel: '6 хоногийн өмнө',
    comment:
      'Улаан концертын гэрэлтэй дэвсгэр үнэхээр тасархай харагддаг юм байна. Ханан дээр өлгөсөн чинь ирсэн найзууд бүгд асуусан.',
    photoFile: 'review-5.jpg',
    photoAlt: 'Ganaa_UB хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-06',
    name: 'anuka.zz',
    rating: 4,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      'Цэнхэр тэнгэр шиг уусалт нь маш зөөлхөн гоё өнгөтэй. Улаанбаатарт хүргэлт нь хурдан ирсэн, сав баглаа боодол найдвартай байлаа.',
    photoFile: 'review-6.jpg',
    photoAlt: 'anuka.zz хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-07',
    name: 'bilguun.o',
    rating: 5,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      '16 дисктэйг нь авч бүх дуртай монгол дуунуудаа нэг дор багтаасан. Нэг бүрийг нь утсаараа дарж сонсоход их гоё мэдрэмж өгдөг.',
    photoFile: 'review-7.jpg',
    photoAlt: 'bilguun.o хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-08',
    name: 'Chimeg_S',
    rating: 5,
    dateLabel: '9 хоногийн өмнө',
    comment:
      'Ээж, ах хоёрт бэлэг болгож хуучны поп стильтэй коллаж дэвсгэртэйг хийлгэсэн. Алтлаг өнгө нь бодит дээрээ маш тансаг харагдаж байна.',
    photoFile: 'review-8.jpg',
    photoAlt: 'Chimeg_S хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-09',
    name: 'Naraa M',
    rating: 5,
    dateLabel: '11 хоногийн өмнө',
    comment:
      'Номин ногоон уусалттай 9 дисктэйг нь авлаа. Жаазны булангийн хийц цэвэрхэн, хананд өлгөхөд жин нь ч яг тохиромжтой.',
    photoFile: 'review-9.jpg',
    photoAlt: 'Naraa M хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-10',
    name: 'temuulen99',
    rating: 4,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      '6 дисктэйг нь найз охиндоо авч өгсөн. Дуугаа өөрөө сонгоод хийлгэдэг нь их таалагдлаа, жижигхэн хөөрхөн бэлэг болсон.',
    photoFile: 'review-10.jpg',
    photoAlt: 'temuulen99 хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-11',
    name: 'Oyunaa.B',
    rating: 5,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      'Шөнийн тэнгэр шиг бараан цэнхэр дэвсгэр нь гэрлийн дор гоё гялалздаг. Дуунууд нь бүтэн тоглодог нь хамгийн том давуу тал байна.',
    photoFile: 'review-11.jpg',
    photoAlt: 'Oyunaa.B хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-12',
    name: 'Zoloo__k',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Нар жаргах өнгөтэйг захиалахад өөрөө зургаа тааруулах хэсэг нь амархан байсан. Ирсэн нь яг өөрийн тохируулснаараа байна.',
    photoFile: 'review-12.jpg',
    photoAlt: 'Zoloo__k хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-13',
    name: 'Erkhem B.',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Хар цагаан коллажтай 16 дисктэй жааз зочны өрөөнд маш цэгцтэй минимал харагдаж байна. Хоёр дахь захиалгаа дахиж хийх бодолтой байгаа.',
    photoFile: 'review-13.jpg',
    photoAlt: 'Erkhem B. хэрэглэгчийн бодит зураг',
  },
  {
    id: 'rev-14',
    name: 'misheel_t',
    rating: 5,
    dateLabel: '1 сарын өмнө',
    comment:
      'Зөөлөн лаванда өнгөтэйг өрөөндөө авсан. Хурдан шуурхай хийж хүргэж өгсөнд баярлалаа, чанартай гоё бүтээгдэхүүн байна.',
    photoFile: 'review-14.jpg',
    photoAlt: 'misheel_t хэрэглэгчийн бодит зураг',
  },
];

export const CUSTOMER_REVIEWS: CustomerReview[] = RAW_CUSTOMER_REVIEWS.map((review) => ({
  ...review,
  photo: resolveLocalReviewPhoto(review.photoFile),
}));
