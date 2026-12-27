import { motion } from 'framer-motion'
import { Brain, ArrowUpRight, ArrowDownRight, CheckCircle2, Minus } from 'lucide-react'

const DIR_META = {
  better: {
    color: '#EC4899',
    bg: 'rgba(236, 72, 153, 0.14)',
    label: 'Boosts fit',
    icon: CheckCircle2,
  },
  tighter: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.14)',
    label: 'Pulls snug',
    icon: ArrowUpRight,
  },
  looser: {
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.14)',
    label: 'Pulls loose',
    icon: ArrowDownRight,
  },
  neutral: {
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.12)',
    label: 'Balanced',
    icon: Minus,
  },
}

export default function ExplainabilityPanel({ factors = [] }) {
  const maxAbs = Math.max(0.25, ...factors.map((f) => Math.abs(f.impact || 0)))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 ring-1 ring-violet-400/25">
            <Brain className="h-4 w-4" />
          </div>
          <div>
            <h4 className="font-display text-sm font-semibold text-white">
              Why This Prediction?
            </h4>
            <p className="text-[11px] text-zinc-400">
              Real LightGBM TreeSHAP feature contributions
            </p>
          </div>
        </div>
        <span className="font-mono-num text-[10px] uppercase tracking-wider text-zinc-500">
          SHAP Log-Odds
        </span>
      </div>

      <div className="space-y-2.5">
        {factors.map((f, idx) => {
          const meta = DIR_META[f.direction] || DIR_META.neutral
          const Icon = meta.icon
          const pct = Math.min(100, (Math.abs(f.impact) / maxAbs) * 100)
          const positive = f.impact >= 0

          return (
            <motion.div
              key={f.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.25 }}
              className="group rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 transition-colors hover:border-white/15 hover:bg-white/[0.045]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: meta.color }} />
                  <span className="truncate text-xs font-semibold text-zinc-100">{f.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                    style={{ color: meta.color, backgroundColor: meta.bg }}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono-num w-12 text-right text-[11px] text-zinc-300">
                    {positive ? '+' : ''}
                    {f.impact.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Diverging bar */}
              <div className="mt-2 grid grid-cols-2 items-center gap-px">
                <div className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-white/[0.05]">
                  {!positive && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 18 }}
                      className="h-full rounded-l-full"
                      style={{ backgroundColor: meta.color }}
                    />
                  )}
                </div>
                <div className="flex h-1.5 justify-start overflow-hidden rounded-r-full bg-white/[0.05]">
                  {positive && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 18 }}
                      className="h-full rounded-r-full"
                      style={{ backgroundColor: meta.color }}
                    />
                  )}
                </div>
              </div>

              <p className="mt-1.5 text-[11px] text-zinc-400">{f.detail}</p>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
