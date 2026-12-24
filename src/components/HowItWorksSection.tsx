import { motion } from 'framer-motion';
import { Disc3, GripVertical, Smartphone } from 'lucide-react';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="w-full bg-[#E8E3D9] text-[#141413] py-16 sm:py-24 border-t border-[#141413]/8"
    >
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.6 }}
          className="mb-10"
        >
          <h2 className="font-display font-bold text-[clamp(1.85rem,3.6vw,2.6rem)] leading-tight text-[#141413]">
            3 алхмаар тохируулна
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              num: '01',
              icon: GripVertical,
              title: 'Чирж тавих',
              desc: 'Дууны жагсаалтаас эсвэл MP3 файлаасаа бариулаас чирж 6 жижиг диск дээр тавина.',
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
                className="pt-5 border-t border-[#141413]/20"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs text-[#912822] font-semibold">
                    {step.num}
                  </span>
                  <Icon className="h-4 w-4 text-[#4F4D47]" />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#141413] mb-1.5">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#4F4D47]">{step.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
