import { motion } from 'framer-motion';
import { Disc3, GripVertical, Smartphone } from 'lucide-react';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative z-10 w-full text-[#0F1E3A] py-14 sm:py-20 overflow-x-clip"
    >
      <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.6 }}
          className="mb-8 sm:mb-10 space-y-1.5"
        >
          <p className="text-xs font-semibold text-[#2563EB]">Хялбар хэрэглээ</p>
          <h2 className="font-display font-bold text-[clamp(1.85rem,3.6vw,2.6rem)] leading-tight text-[#0F1E3A]">
            3 алхмаар тохируулна
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {[
            {
              num: '01',
              icon: GripVertical,
              title: 'Чирж тавих',
              desc: 'Дууны жагсаалтаас эсвэл MP3 файлаасаа бариулаас чирж жижиг диск дээр тавина.',
            },
            {
              num: '02',
              icon: Disc3,
              title: 'Том диск дээр тоглуулах',
              desc: 'Аль ч дууг том цэнхэр пянз дээр тавихад гэрэл асч, пянз эргэлдэн тоглоно.',
            },
            {
              num: '03',
              icon: Smartphone,
              title: 'Утсаа хүргээд сонсох',
              desc: 'NFC диск бүрд гар утсаа ойртуулахад оноосон дуу тань шууд тоглож эхэлнэ.',
            },
          ].map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, delay: i * 0.08 }}
                whileHover={{ y: -4 }}
                className="glass-card rounded-[28px] p-6 transition-shadow hover:shadow-[0_20px_46px_rgba(37,99,235,0.16)]"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs text-[#2563EB] font-bold">
                    {step.num}
                  </span>
                  <span className="h-10 w-10 rounded-2xl bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0F1E3A] mb-1.5">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#475D82]">{step.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
