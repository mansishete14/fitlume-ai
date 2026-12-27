import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'

export default function SizeScrubber({
  sizes = [],
  selectedSizeNum,
  onSelect,
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium uppercase tracking-widest text-zinc-400">
          Size Scrubber (US)
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-pink-300">
          <Sparkles className="h-3.5 w-3.5" />
          Tap any size to compare fit
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
        {sizes.map((s) => {
          const isSelected = Math.abs(s.size_num - selectedSizeNum) < 0.01
          const fitPct = Math.round((s.probabilities?.fit ?? 0) * 100)
          const dotColor =
            fitPct >= 72
              ? '#EC4899'
              : s.probabilities?.too_small > s.probabilities?.too_large
                ? '#F59E0B'
                : '#38BDF8'

          return (
            <button
              key={s.size_num}
              type="button"
              onClick={() => onSelect(s.size_num)}
              className="group relative flex flex-col items-center justify-center rounded-2xl px-1 py-3 text-center transition-transform active:scale-95"
            >
              {isSelected && (
                <motion.div
                  layoutId="activeSizePill"
                  className="absolute inset-0 rounded-2xl border border-pink-400/70 bg-gradient-to-b from-pink-500/28 to-violet-600/20 shadow-[0_0_24px_rgba(236,72,153,0.35)]"
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                />
              )}
              {!isSelected && (
                <div className="absolute inset-0 rounded-2xl border border-white/[0.08] bg-white/[0.03] transition-colors group-hover:border-white/20 group-hover:bg-white/[0.07]" />
              )}

              {s.is_best && (
                <span className="absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-pink-500 to-violet-500 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white shadow-lg shadow-pink-500/40">
                  Best
                </span>
              )}

              <span className="relative z-10 text-[10px] font-medium text-zinc-400 group-hover:text-zinc-200">
                {s.letter}
              </span>
              <span
                className={`font-display relative z-10 text-base font-bold ${
                  isSelected ? 'text-white' : 'text-zinc-200'
                }`}
              >
                {s.short}
              </span>
              <div className="relative z-10 mt-1 flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="font-mono-num text-[9px] text-zinc-400">{fitPct}%</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
