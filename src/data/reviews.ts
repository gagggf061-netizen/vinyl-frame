import reviewDeskSceneImg from '../assets/images/review_desk_scene_1798315442108.jpg';
import reviewKeyboardSceneImg from '../assets/images/review_keyboard_scene_1798315443517.jpg';
import reviewRedConcertImg from '../assets/images/review_red_concert_1798315443272.jpg';
import reviewPopCollageImg from '../assets/images/review_pop_collage_1798315444213.jpg';
import reviewBlueGradientImg from '../assets/images/review_blue_gradient_1798315445135.jpg';
import reviewerAvatarsGridImg from '../assets/images/reviewer_avatars_grid_1798315445102.jpg';

export const REVIEWER_AVATARS_GRID = reviewerAvatarsGridImg;

export type ComposedFramePhotoSpec = {
  kind: 'composed';
  frameId: 'frame-blue-6' | 'frame-blue-9' | 'frame-blue-12' | 'frame-blue-16';
  sceneBg: string; // Outer room/wall/desk backdrop CSS
  backingMode: 'gradient' | 'collage' | 'mono-collage';
  backingGradient?: string;
  trackOffset: number; // Start offset into MONGOLIAN_TRACKS for disc covers & collage
  tiltDeg?: number;
  shadowTone?: string;
};

export type StaticFramePhotoSpec = {
  kind: 'photo';
  src: string;
  alt: string;
  objectPosition?: string;
};

export interface CustomerReview {
  id: string;
  name: string;
  rating: 4 | 5;
  dateLabel: string;
  comment: string;
  avatarRow: 0 | 1 | 2 | 3;
  avatarCol: 0 | 1 | 2 | 3;
  photo: StaticFramePhotoSpec | ComposedFramePhotoSpec;
}

export const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-01',
    name: 'Saruulbn',
    rating: 5,
    dateLabel: '2 хоногийн өмнө',
    comment:
      'Найз залуугийнхаа төрсөн өдөрт захиалсан. Ширээн дээр нь яг гоё зохиж байна, утсаараа хүргэхэд л дуу шууд тоглоод үнэхээр баярласан.',
    avatarRow: 0,
    avatarCol: 0,
    photo: {
      kind: 'photo',
      src: reviewDeskSceneImg,
      alt: 'Ширээн дээр тавьсан 9 дисктэй дулаахан градиент дэвсгэртэй винил жааз',
      objectPosition: 'center center',
    },
  },
  {
    id: 'rev-02',
    name: 'B.Tseekvv',
    rating: 5,
    dateLabel: '3 хоногийн өмнө',
    comment:
      '9 дисктэй градиент артайг нь авлаа. Өнгөний уусалт, хар хүрээний чанар бодит дээрээ зурагнаасаа ч илүү цэвэрхэн юм байна.',
    avatarRow: 0,
    avatarCol: 1,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-9',
      sceneBg: 'linear-gradient(155deg, #E8DFD3 0%, #D3C5B3 52%, #BFA993 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(135deg, #FDE2CC 0%, #F5B8BC 48%, #B8B5E8 100%)',
      trackOffset: 0,
      tiltDeg: -1.4,
    },
  },
  {
    id: 'rev-03',
    name: 'nomio_mgl',
    rating: 5,
    dateLabel: '4 хоногийн өмнө',
    comment:
      'Ажлынхаа ширээн дээр гарныхаа ард тавьсан чинь өрөөний уур амьсгал тэр чигтээ өөр болчихлоо. Орой бүр асааж дуу сонсдог болсон.',
    avatarRow: 0,
    avatarCol: 2,
    photo: {
      kind: 'photo',
      src: reviewKeyboardSceneImg,
      alt: 'Механик гарны ард байрлуулсан цэнхэр градиенттэй винил жааз',
      objectPosition: 'center center',
    },
  },
  {
    id: 'rev-04',
    name: 'Т.Энхболд',
    rating: 5,
    dateLabel: '5 хоногийн өмнө',
    comment:
      'Дуртай дуунуудынхаа коверыг ард нь коллаж болгоод хийлгэсэн. Дууны холбоос бүгд яг таг, NFC нь шууд уншиж байна.',
    avatarRow: 0,
    avatarCol: 3,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-12',
      sceneBg: 'linear-gradient(160deg, #EFEBE3 0%, #DDD6C9 60%, #C8BCAE 100%)',
      backingMode: 'collage',
      trackOffset: 8,
      tiltDeg: 1.1,
    },
  },
  {
    id: 'rev-05',
    name: 'Ganaa_UB',
    rating: 5,
    dateLabel: '6 хоногийн өмнө',
    comment:
      'Улаан концертын гэрэлтэй дэвсгэр үнэхээр тасархай харагддаг юм байна. Ханан дээр өлгөсөн чинь ирсэн найзууд бүгд асуусан.',
    avatarRow: 1,
    avatarCol: 0,
    photo: {
      kind: 'photo',
      src: reviewRedConcertImg,
      alt: 'Ханан дээр өлгөсөн улаан концертын дэвсгэртэй винил жааз',
      objectPosition: 'center center',
    },
  },
  {
    id: 'rev-06',
    name: 'anuka.zz',
    rating: 4,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      'Цэнхэр тэнгэр шиг уусалт нь маш зөөлхөн гоё өнгөтэй. Улаанбаатарт хүргэлт нь хурдан ирсэн, сав баглаа боодол найдвартай байлаа.',
    avatarRow: 1,
    avatarCol: 1,
    photo: {
      kind: 'photo',
      src: reviewBlueGradientImg,
      alt: 'Тавиур дээр тавьсан цэнхэр градиент дэвсгэртэй 6 дисктэй жааз',
      objectPosition: 'center center',
    },
  },
  {
    id: 'rev-07',
    name: 'bilguun.o',
    rating: 5,
    dateLabel: '1 долоо хоногийн өмнө',
    comment:
      '16 дисктэйг нь авч бүх дуртай монгол дуунуудаа нэг дор багтаасан. Нэг бүрийг нь утсаараа дарж сонсоход их гоё мэдрэмж өгдөг.',
    avatarRow: 1,
    avatarCol: 2,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-16',
      sceneBg: 'linear-gradient(150deg, #F3F0EA 0%, #E5E0D6 55%, #D4CCC0 100%)',
      backingMode: 'collage',
      trackOffset: 16,
      tiltDeg: -0.9,
    },
  },
  {
    id: 'rev-08',
    name: 'Chimeg_S',
    rating: 5,
    dateLabel: '9 хоногийн өмнө',
    comment:
      'Ээж, ах хоёрт бэлэг болгож хуучны поп стильтэй коллаж дэвсгэртэйг хийлгэсэн. Алтлаг өнгө нь бодит дээрээ маш тансаг харагдаж байна.',
    avatarRow: 1,
    avatarCol: 3,
    photo: {
      kind: 'photo',
      src: reviewPopCollageImg,
      alt: 'Хар алтлаг поп концертын коллаж дэвсгэртэй 12 дисктэй винил жааз',
      objectPosition: 'center center',
    },
  },
  {
    id: 'rev-09',
    name: 'Naraa M',
    rating: 5,
    dateLabel: '11 хоногийн өмнө',
    comment:
      'Номин ногоон уусалттай 9 дисктэйг нь авлаа. Жаазны булангийн хийц цэвэрхэн, хананд өлгөхөд жин нь ч яг тохиромжтой.',
    avatarRow: 2,
    avatarCol: 0,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-9',
      sceneBg: 'linear-gradient(160deg, #2F3539 0%, #1E2225 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(145deg, #0F3D4C 0%, #2C7A82 48%, #9CE0DC 100%)',
      trackOffset: 24,
      tiltDeg: 1.2,
    },
  },
  {
    id: 'rev-10',
    name: 'temuulen99',
    rating: 4,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      '6 дисктэйг нь найз охиндоо авч өгсөн. Дуугаа өөрөө сонгоод хийлгэдэг нь их таалагдлаа, жижигхэн хөөрхөн бэлэг болсон.',
    avatarRow: 2,
    avatarCol: 1,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-6',
      sceneBg: 'linear-gradient(145deg, #F6F2EB 0%, #E7E0D4 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(135deg, #FFFBF3 0%, #EFE4D3 55%, #DFCBB0 100%)',
      trackOffset: 30,
      tiltDeg: -1.1,
    },
  },
  {
    id: 'rev-11',
    name: 'Oyunaa.B',
    rating: 5,
    dateLabel: '2 долоо хоногийн өмнө',
    comment:
      'Шөнийн тэнгэр шиг бараан цэнхэр дэвсгэр нь гэрлийн дор гоё гялалздаг. Дуунууд нь бүтэн тоглодог нь хамгийн том давуу тал байна.',
    avatarRow: 2,
    avatarCol: 2,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-12',
      sceneBg: 'linear-gradient(155deg, #3A3735 0%, #262423 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(135deg, #161B3A 0%, #3E3572 52%, #7F5A83 100%)',
      trackOffset: 38,
      tiltDeg: -1.0,
    },
  },
  {
    id: 'rev-12',
    name: 'Zoloo__k',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Нар жаргах өнгөтэйг захиалахад өөрөө зургаа тааруулах хэсэг нь амархан байсан. Ирсэн нь яг өөрийн тохируулснаараа байна.',
    avatarRow: 2,
    avatarCol: 3,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-6',
      sceneBg: 'linear-gradient(160deg, #E7D9C9 0%, #CFC0AE 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(140deg, #FCE0B8 0%, #EA9E7B 54%, #9C4E4A 100%)',
      trackOffset: 46,
      tiltDeg: 1.5,
    },
  },
  {
    id: 'rev-13',
    name: 'Erkhem B.',
    rating: 5,
    dateLabel: '3 долоо хоногийн өмнө',
    comment:
      'Хар цагаан коллажтай 16 дисктэй жааз зочны өрөөнд маш цэгцтэй минимал харагдаж байна. Хоёр дахь захиалгаа дахиж хийх бодолтой байгаа.',
    avatarRow: 3,
    avatarCol: 0,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-16',
      sceneBg: 'linear-gradient(155deg, #E4E1DB 0%, #CAC5BC 100%)',
      backingMode: 'mono-collage',
      trackOffset: 56,
      tiltDeg: 0.8,
    },
  },
  {
    id: 'rev-14',
    name: 'misheel_t',
    rating: 5,
    dateLabel: '1 сарын өмнө',
    comment:
      'Зөөлөн лаванда өнгөтэйг өрөөндөө авсан. Хурдан шуурхай хийж хүргэж өгсөнд баярлалаа, чанартай гоё бүтээгдэхүүн байна.',
    avatarRow: 3,
    avatarCol: 1,
    photo: {
      kind: 'composed',
      frameId: 'frame-blue-9',
      sceneBg: 'linear-gradient(150deg, #F1EDF5 0%, #DFD8E6 100%)',
      backingMode: 'gradient',
      backingGradient: 'linear-gradient(135deg, #F3D9E5 0%, #D9CEF2 52%, #C9E2F5 100%)',
      trackOffset: 70,
      tiltDeg: -0.9,
    },
  },
];
