/**
 * Real Customer Reviews Data
 * Photos live under public/images/reviews/review-1.jpg .. review-14.jpg
 * (served at /images/reviews/review-1.jpg .. /images/reviews/review-14.jpg).
 * Crop rectangles specify the clean product-only area inside each screenshot
 * (percentage bounds of the unmodified JPEG) so no letterbox bars, UI dots,
 * or caption strips appear in the 4:3 review card frame.
 */

export interface ReviewPhotoCrop {
  /** Intrinsic image dimensions (px) */
  imgW: number;
  imgH: number;
  /** Safe product-only bounds as percentages (0–100) of the original image */
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Optional vertical focal point (0–100) inside the original image */
  focusY?: number;
  /** Optional horizontal focal point (0–100) inside the original image */
  focusX?: number;
}

export interface CustomerReview {
  id: string;
  name: string;
  rating: 4 | 5;
  dateLabel: string;
  comment: string;
  photo: string;
  photoAlt: string;
  photoCrop?: ReviewPhotoCrop;
}

export const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-01',
    name: 'Saruulbn',
    rating: 5,
    dateLabel: '2 хоногийн өмнө',
    comment:
      'Найз залуугийнхаа төрсөн өдөрт захиалсан. Ширээн дээр нь яг гоё зохиж байна, утсаараа хүргэхэд л дуу шууд тоглоод үнэхээр баярласан.',
    photo: '/images/reviews/review-1.jpg',
    photoAlt: 'Saruulbn хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 17, top: 18, right: 93, bottom: 85, focusY: 46 },
  },
  {
    id: 'rev-02',
    name: 'B.Tseekvv',
    rating: 5,
    dateLabel: '3 хоногийн өмнө',
    comment:
      '9 дисктэй градиент артайг нь авлаа. Өнгөний уусалт, хар хүрээний чанар бодит дээрээ зурагнаасаа ч илүү цэвэрхэн юм байна.',
    photo: '/images/reviews/review-2.jpg',
    photoAlt: 'B.Tseekvv хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 21, top: 15, right: 91, bottom: 48 },
  },
  {
    id: 'rev-03',
    name: 'nomio_mgl',
    rating: 5,
    dateLabel: '4 хоногийн өмнө',
    comment:
      'Ажлынхаа ширээн дээр гарныхаа ард тавьсан чинь өрөөний уур амьсгал тэр чигтээ өөр болчихлоо. Орой бүр асааж дуу сонсдог болсон.',
    photo: '/images/reviews/review-3.jpg',
    photoAlt: 'nomio_mgl хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 12, top: 30, right: 97, bottom: 72 },
  },
  {
    id: 'rev-04',
    name: 'Т.Энхболд',
    rating: 5,
    dateLabel: '5 хоногийн өмнө',
    comment:
      'Дуртай дуунуудынхаа коверыг ард нь коллаж болгоод хийлгэсэн. Дууны холбоос бүгд яг таг, NFC нь шууд уншиж байна.',
    photo: '/images/reviews/review-4.jpg',
    photoAlt: 'Т.Энхболд хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 26, top: 26, right: 89, bottom: 76, focusY: 50 },
  },
  {
    id: 'rev-05',
    name: 'Ganaa_UB',
    rating: 5,
    dateLabel: '6 хоногийн өмнө',
    comment:
      'Улаан концертын гэрэлтэй дэвсгэр үнэхээр тасархай харагддаг юм байна. Ханан дээр өлгөсөн чинь ирсэн найзууд бүгд асуусан.',
    photo: '/images/reviews/review-5.jpg',
    photoAlt: 'Ganaa_UB хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 787, imgH: 1249, left: 17, top: 34, right: 98, bottom: 72 },
  },
  {
    id: 'rev-06',
    name: 'anuka.zz',
    rating: 4,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      'Цэнхэр тэнгэр шиг уусалт нь маш зөөлхөн гоё өнгөтэй. Улаанбаатарт хүргэлт нь хурдан ирсэн, сав баглаа боодол найдвартай байлаа.',
    photo: '/images/reviews/review-6.jpg',
    photoAlt: 'anuka.zz хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 20, top: 27, right: 92, bottom: 84, focusY: 51 },
  },
  {
    id: 'rev-07',
    name: 'bilguun.o',
    rating: 5,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      '16 дисктэйг нь авч бүх дуртай монгол дуунуудаа нэг дор багтаасан. Нэг бүрийг нь утсаараа дарж сонсоход их гоё мэдрэмж өгдөг.',
    photo: '/images/reviews/review-7.jpg',
    photoAlt: 'bilguun.o хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 16, top: 36, right: 96, bottom: 68, focusX: 58 },
  },
  {
    id: 'rev-08',
    name: 'Chimeg_S',
    rating: 5,
    dateLabel: '9 хоногийн өмнө',
    comment:
      'Ээж, ах хоёрт бэлэг болгож хуучны поп стильтэй коллаж дэвсгэртэйг хийлгэсэн. Алтлаг өнгө нь бодит дээрээ маш тансаг харагдаж байна.',
    photo: '/images/reviews/review-8.jpg',
    photoAlt: 'Chimeg_S хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 0, top: 20, right: 94, bottom: 96, focusY: 52 },
  },
  {
    id: 'rev-09',
    name: 'Naraa M',
    rating: 5,
    dateLabel: '11 хоногийн өмнө',
    comment:
      'Номин ногоон уусалттай 9 дисктэйг нь авлаа. Жаазны булангийн хийц цэвэрхэн, хананд өлгөхөд жин нь ч яг тохиромжтой.',
    photo: '/images/reviews/review-9.jpg',
    photoAlt: 'Naraa M хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 15, top: 31, right: 96, bottom: 72 },
  },
  {
    id: 'rev-10',
    name: 'temuulen99',
    rating: 4,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      '6 дисктэйг нь найз охиндоо авч өгсөн. Дуугаа өөрөө сонгоод хийлгэдэг нь их таалагдлаа, жижигхэн хөөрхөн бэлэг болсон.',
    photo: '/images/reviews/review-10.jpg',
    photoAlt: 'temuulen99 хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 4, top: 0, right: 96, bottom: 92, focusY: 42 },
  },
  {
    id: 'rev-11',
    name: 'Oyunaa.B',
    rating: 5,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      'Шөнийн тэнгэр шиг бараан цэнхэр дэвсгэр нь гэрлийн дор гоё гялалздаг. Дуунууд нь бүтэн тоглодог нь хамгийн том давуу тал байна.',
    photo: '/images/reviews/review-11.jpg',
    photoAlt: 'Oyunaa.B хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 2, top: 4, right: 95, bottom: 97, focusY: 36 },
  },
  {
    id: 'rev-12',
    name: 'Zoloo__k',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Нар жаргах өнгөтэйг захиалахад өөрөө зургаа тааруулах хэсэг нь амархан байсан. Ирсэн нь яг өөрийн тохируулснаараа байна.',
    photo: '/images/reviews/review-12.jpg',
    photoAlt: 'Zoloo__k хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 6, top: 31, right: 99, bottom: 72 },
  },
  {
    id: 'rev-13',
    name: 'Erkhem B.',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Хар цагаан коллажтай 16 дисктэй жааз зочны өрөөнд маш цэгцтэй минимал харагдаж байна. Хоёр дахь захиалгаа дахиж хийх бодолтой байгаа.',
    photo: '/images/reviews/review-13.jpg',
    photoAlt: 'Erkhem B. хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 0, top: 24, right: 98, bottom: 80, focusY: 48 },
  },
  {
    id: 'rev-14',
    name: 'misheel_t',
    rating: 5,
    dateLabel: '1 сарын өмнө',
    comment:
      'Зөөлөн лаванда өнгөтэйг өрөөндөө авсан. Хурдан шуурхай хийж хүргэж өгсөнд баярлалаа, чанартай гоё бүтээгдэхүүн байна.',
    photo: '/images/reviews/review-14.jpg',
    photoAlt: 'misheel_t хэрэглэгчийн бодит зураг',
    photoCrop: { imgW: 813, imgH: 1249, left: 5, top: 9, right: 97, bottom: 95, focusY: 36 },
  },
];
