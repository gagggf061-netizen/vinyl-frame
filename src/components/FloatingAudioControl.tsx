import { Pause, Play } from 'lucide-react';
import { motion } from 'framer-motion';

interface FloatingAudioControlProps {
  isPlaying: boolean;
  onToggle: () => void;
  className?: string;
}

export function FloatingAudioControl({
  isPlaying,
  onToggle,
  className = '',
}: FloatingAudioControlProps) {
  return (
    <motion.button
      type="button"
      data-ambient-toggle="true"
      onClick={onToggle}
      initial={{ opacity: 0, y: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2, scale: 1.03 }}
      whileTap={{ scale: 0.95 }}
      aria-label={isPlaying ? 'Арын ая зогсоох' : 'Арын ая тоглуулах'}
      aria-pressed={isPlaying}
      className={`fixed bottom-4 right-4 z-40 h-11 px-3.5 rounded-full bg-[#141413]/92 text-[#F2EFE9] border border-white/15 backdrop-blur-md shadow-[0_12px_30px_rgba(0,0,0,0.28)] hover:bg-[#912822] transition-colors flex items-center gap-2.5 cursor-pointer ${className}`}
    >
      <span className="h-6 w-6 rounded-full bg-white/14 flex items-center justify-center shrink-0">
        {isPlaying ? (
          <Pause className="h-3 w-3 fill-current" />
        ) : (
          <Play className="h-3 w-3 fill-current ml-0.5" />
        )}
      </span>

      {/* Animated equalizer bars while playing */}
      <span className="flex items-end gap-[2.5px] h-3.5 w-4 shrink-0" aria-hidden="true">
        <span
          className={`w-[2.5px] h-full rounded-full bg-[#F2EFE9] origin-bottom transition-transform ${
            isPlaying ? 'animate-eq-1' : 'scale-y-[0.3] opacity-60'
          }`}
        />
        <span
          className={`w-[2.5px] h-full rounded-full bg-[#F2EFE9] origin-bottom transition-transform ${
            isPlaying ? 'animate-eq-2' : 'scale-y-[0.55] opacity-60'
          }`}
        />
        <span
          className={`w-[2.5px] h-full rounded-full bg-[#F2EFE9] origin-bottom transition-transform ${
            isPlaying ? 'animate-eq-3' : 'scale-y-[0.35] opacity-60'
          }`}
        />
        <span
          className={`w-[2.5px] h-full rounded-full bg-[#F2EFE9] origin-bottom transition-transform ${
            isPlaying ? 'animate-eq-4' : 'scale-y-[0.45] opacity-60'
          }`}
        />
      </span>

      <span className="text-xs font-semibold whitespace-nowrap hidden sm:inline">
        {isPlaying ? 'Демо ая' : 'Ая асаах'}
      </span>
    </motion.button>
  );
}
