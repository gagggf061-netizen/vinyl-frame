import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BatteryCharging,
  Bluetooth,
  Check,
  ChevronDown,
  Disc3,
  Gift,
  Home,
  Layers,
  Sparkles,
} from 'lucide-react';

const FRAME_TYPES = [
  { count: '6', label: 'дисктэй', note: 'эргэдэг гэрэлтэй' },
  { count: '9', label: 'босоо', note: 'эргэдэг гэрэлтэй' },
  { count: '9', label: 'хэвтээ', note: 'эргэдэг гэрэлтэй' },
  { count: '9', label: 'шинэ', note: 'эргэдэг гэрэлтэй' },
  { count: '12', label: 'дисктэй', note: 'эргэдэг гэрэлтэй' },
  { count: '16', label: 'дисктэй', note: 'эргэдэг гэрэлтэй' },
];

const VERSION_HIGHLIGHTS = [
  {
    id: 'bluetooth',
    icon: Bluetooth,
    title: 'Bluetooth-тэй',
    detail: 'Утсандаа холбож дуугаа шууд тоглуулна. 9 / босоо 9 / 12 / 16 дисктэй сонголттой.',
  },
  {
    id: 'rechargeable',
    icon: BatteryCharging,
    title: 'Цэнэглэдэг гэрэлтэй',
    detail: 'Цэнэглээд хүссэн газраа тавих боломжтой, эргэдэг гэрэлтэй.',
  },
  {
    id: 'standard',
    icon: Sparkles,
    title: 'Энгийн эргэдэг гэрэлтэй',
    detail: 'Том пянз эргэж, дулаан арын гэрэл зөөлөн асах сонгодог загвар.',
  },
];

const STYLES = [
  { name: 'Винил хувилбар', detail: 'Дурын дуу + зураг' },
  { name: 'Градиент акрил хувилбар', detail: 'Дурын дуу + зураг' },
];

const SPECS = [
  { label: 'Жааз', value: 'Модон' },
  { label: 'Хэлбэр', value: 'Дөрвөлжин' },
  { label: 'Төрөл', value: 'Эргэдэг' },
  { label: 'Тавих газар', value: 'Ширээний тавцанд тавина' },
];

const ROOMS = ['Зочны өрөө', 'Унтлагын өрөө', 'Хүүхдийн өрөө'];
const GIFTS = ['Хосууд', 'Дотнын найзууд', 'Багшдаа бэлэглэхэд'];

export function ProductDetailsSection() {
  const [openVersion, setOpenVersion] = useState<string | null>('bluetooth');

  return (
    <section
      id="details"
      className="w-full bg-[#F2EFE9] text-[#141413] py-14 sm:py-20 border-t border-[#141413]/8 overflow-x-clip font-sans"
    >
      <div className="w-full max-w-[780px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="space-y-1.5"
        >
          <p className="text-xs font-semibold text-[#912822]">
            Бүтээгдэхүүний мэдээлэл
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-[#141413]">
            Дэлгэрэнгүй мэдээлэл
          </h2>
        </motion.div>

        {/* 1. Товч танилцуулга */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6 space-y-3 shadow-sm"
        >
          <h3 className="text-base sm:text-lg font-bold text-[#141413] flex items-center gap-2">
            <Disc3 className="h-4.5 w-4.5 text-[#912822] shrink-0" />
            <span>Товч танилцуулга</span>
          </h3>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#383835]">
            Эргэдэг гэрэлтэй винил дууны жааз. Дурын дуу болон зургаар захиалж хийлгэнэ.
          </p>
          <ul className="space-y-2 pt-1">
            {[
              'Том пянз эргэж, арын гэрэл нь асна',
              'Жижиг диск бүрд тусдаа дуу онооно',
              'Дурын дуу, зургийг захиалгаар тохируулна',
            ].map((line) => (
              <li
                key={line}
                className="flex items-start gap-2.5 text-sm text-[#454542] leading-snug"
              >
                <Check className="h-4 w-4 text-[#912822] shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        {/* 2. Төрлүүд */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#141413] flex items-center gap-2">
              <Layers className="h-4.5 w-4.5 text-[#912822] shrink-0" />
              <span>Төрлүүд</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#525250]">
              Бүгд эргэдэг гэрэлтэй, захиалгаар өөрчлөх боломжтой.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {FRAME_TYPES.map((item) => (
              <div
                key={`${item.count}-${item.label}`}
                className="rounded-xl border border-black/10 bg-[#F7F5F0] px-3.5 py-3 flex flex-col gap-0.5"
              >
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-bold text-[#141413] tabular-nums leading-none">
                    {item.count}
                  </span>
                  <span className="text-sm font-semibold text-[#141413]">
                    {item.label}
                  </span>
                </div>
                <span className="text-xs text-[#525250]">{item.note}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* 3. Хувилбарууд ба давуу тал (clean accordion + style cards) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <h3 className="text-base sm:text-lg font-bold text-[#141413]">
            Хувилбарууд ба давуу тал
          </h3>

          <div className="divide-y divide-black/10 border border-black/10 rounded-xl overflow-hidden">
            {VERSION_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              const isOpen = openVersion === item.id;
              return (
                <div key={item.id} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenVersion((prev) => (prev === item.id ? null : item.id))}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 text-[#912822] shrink-0" />
                      <span className="text-sm font-semibold text-[#141413]">
                        {item.title}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#525250] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <p className="px-4 pb-4 text-sm text-[#454542] leading-relaxed">
                          {item.detail}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {STYLES.map((style) => (
              <div
                key={style.name}
                className="rounded-xl bg-[#F7F5F0] border border-black/8 px-4 py-3 space-y-0.5"
              >
                <p className="text-sm font-bold text-[#141413]">{style.name}</p>
                <p className="text-xs text-[#525250]">{style.detail}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* 4. Үзүүлэлт & 5. Хаана тохиромжтой */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {/* Үзүүлэлт */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl border border-black/10 bg-white p-5 space-y-3 shadow-sm"
          >
            <h3 className="text-base font-bold text-[#141413]">Үзүүлэлт</h3>
            <dl className="divide-y divide-black/8">
              {SPECS.map((spec) => (
                <div
                  key={spec.label}
                  className="py-2.5 flex items-baseline justify-between gap-3 text-sm"
                >
                  <dt className="text-[#525250] shrink-0">{spec.label}</dt>
                  <dd className="font-semibold text-[#141413] text-right">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </motion.div>

          {/* Хаана тохиромжтой */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="rounded-2xl border border-black/10 bg-white p-5 space-y-4 shadow-sm"
          >
            <h3 className="text-base font-bold text-[#141413]">Хаана тохиромжтой</h3>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#525250] flex items-center gap-1.5">
                <Home className="h-3.5 w-3.5 text-[#912822]" />
                <span>Өрөө</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ROOMS.map((room) => (
                  <span
                    key={room}
                    className="rounded-full bg-[#F7F5F0] border border-black/10 px-3 py-1 text-xs font-medium text-[#141413]"
                  >
                    {room}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#525250] flex items-center gap-1.5">
                <Gift className="h-3.5 w-3.5 text-[#912822]" />
                <span>Бэлэглэхэд</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GIFTS.map((gift) => (
                  <span
                    key={gift}
                    className="rounded-full bg-[#F7F5F0] border border-black/10 px-3 py-1 text-xs font-medium text-[#141413]"
                  >
                    {gift}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* 6. Тэмдэглэл */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45 }}
          className="rounded-2xl border border-[#912822]/25 bg-[#912822]/6 px-5 py-4"
        >
          <p className="text-xs font-bold text-[#912822] mb-1">Тэмдэглэл</p>
          <p className="text-sm font-medium text-[#141413] leading-relaxed">
            Бэлэн бүтээгдэхүүн илгээгдэнэ, захиалгаар өөрчлөх боломжтой.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
