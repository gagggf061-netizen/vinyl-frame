import { motion } from 'framer-motion';
import { Disc3, Home, Music, ShoppingBag } from 'lucide-react';
import type { AppView } from '../types';

interface BottomGlassNavProps {
  activeView: AppView;
  onGoHome: () => void;
  onGoFrame: () => void;
  onGoSongs: () => void;
  onGoOrder: () => void;
}

export function BottomGlassNav({
  activeView,
  onGoHome,
  onGoFrame,
  onGoSongs,
  onGoOrder,
}: BottomGlassNavProps) {
  const items = [
    {
      id: 'home',
      label: 'Нүүр',
      icon: Home,
      active: activeView === 'main',
      onClick: onGoHome,
    },
    {
      id: 'frame',
      label: 'Жааз',
      icon: Disc3,
      active: false,
      onClick: onGoFrame,
    },
    {
      id: 'songs',
      label: 'Дуу',
      icon: Music,
      active: activeView === 'songs',
      onClick: onGoSongs,
    },
    {
      id: 'order',
      label: 'Захиалга',
      icon: ShoppingBag,
      active: activeView === 'order',
      onClick: onGoOrder,
    },
  ];

  return (
    <div className="md:hidden fixed bottom-3 inset-x-0 z-40 px-4 pointer-events-none flex justify-center">
      <motion.nav
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Доод цэс"
        className="pointer-events-auto glass-nav h-14 w-full max-w-[360px] rounded-full px-1.5 flex items-center justify-between gap-1"
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex-1 h-11 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer active:scale-95 ${
                item.active
                  ? 'bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.34)]'
                  : 'text-[#334B72] hover:bg-white/60 hover:text-[#0F1E3A]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </motion.nav>
    </div>
  );
}
