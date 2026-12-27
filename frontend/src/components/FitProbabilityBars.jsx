import { motion } from 'framer-motion'
import AnimatedNumber from './AnimatedNumber'

export default function FitProbabilityBars({
  probabilities = { too_small: 0.12, fit: 0.79, too_large: 0.09 },
  title = 'Size 6 Dress',
  subtitle = 'calibrated LightGBM prediction',
  compact = false,
}) {
  const rows = [
    {
      key: 'too_small',
      label: 'too small',
      pct: probabilities.too_small * 100,
      barGradient: 'linear-gradient(90deg, #F59E0B 0%, #FB7185 100%)',
      glow: 'rgba(245, 158, 11, 0.35)',
    },
    {
      key: 'fit',
      label: 'fit',
      pct: probabilities.fit * 100,
      barGradient: 'linear-gradient(90deg, #EC4899 0%, #F472B6 55%, #C084FC 100%)',
      glow: 'rgba(236, 72, 153, 0.52)',
    },
    {
      key: 'too_large',
      label: 'too large',
      pct: probabilities.too_large * 100,
      barGradient: 'linear-gradient(90deg, #6366F1 0%, #38BDF8 100%)',
      glow: 'rgba(56, 189, 248, 0.35)',
    },
  ]

  const bestKey = rows.reduce((a, b) => (b.pct > a.pct ? b : a)).key

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      <div className="flex items-baseline justify-between">
        <div>
          <h4 className={`font-display font-semibold text-white ${compact ? 'text-sm' : 'text-base'}`}>
            {title}
          </h4>
          {subtitle && (
            <p className="text-[11px] tracking-wide text-zinc-400">{subtitle}</p>
          )}
        </div>
        <span className="font-mono-num rounded-full border border-pink-500/25 bg-pink-500/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-pink-300">
          live
        </span>
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const isBest = row.key === bestKey
          return (
            <div key={row.key} className="grid grid-cols-[76px_1fr_48px] items-center gap-3">
              <span
                className={`text-xs font-medium tracking-wide ${
                  isBest ? 'text-white' : 'text-zinc-400'
                }`}
              >
                {row.label}
              </span>

              <div className="relative h-4 overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/[0.06]">
                <motion.div
                  className="relative h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(2, Math.min(100, row.pct))}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 0.7 }}
                  style={{
                    background: row.barGradient,
                    boxShadow: isBest ? `0 0 22px ${row.glow}` : 'none',
                  }}
                >
                  {isBest && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                      animate={{ x: ['-120%', '180%'] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.4 }}
                    />
                  )}
                </motion.div>
              </div>

              <div className={`text-right text-sm font-semibold ${isBest ? 'text-white' : 'text-zinc-300'}`}>
                <AnimatedNumber value={row.pct} decimals={0} suffix="%" />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
