import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUp, ArrowDown, Check, Search, Store, Info } from 'lucide-react'
import SpotlightCard from './SpotlightCard'

const REGION_TABS = [
  { id: 'all', label: 'All Brands' },
  { id: 'india', label: 'India' },
  { id: 'ethnic', label: 'Ethnic & Fusion' },
  { id: 'global', label: 'Global' },
  { id: 'real', label: 'Real Dataset' },
]

const SCALE_LABELS = ['XS', 'XS', 'S', 'M', 'M', 'L', 'L', 'XL', 'XL', 'XXL']

export default function BrandCompareView({ data, profile, categoryLabel = 'Dress' }) {
  const [regionFilter, setRegionFilter] = useState('all')
  const [query, setQuery] = useState('')

  const brands = useMemo(() => {
    if (!data?.brands) return []
    return data.brands.filter((b) => {
      const matchesQ =
        !query.trim() ||
        b.name.toLowerCase().includes(query.toLowerCase()) ||
        b.style.toLowerCase().includes(query.toLowerCase())
      if (!matchesQ) return false
      if (regionFilter === 'india') return b.region.toLowerCase().includes('india')
      if (regionFilter === 'ethnic') return b.region.toLowerCase().includes('ethnic')
      if (regionFilter === 'global') return b.region.toLowerCase().includes('global')
      if (regionFilter === 'real') return b.data_source.toLowerCase().includes('real dataset')
      return true
    })
  }, [data, regionFilter, query])

  if (!data) {
    return (
      <div className="glass-panel flex h-72 items-center justify-center rounded-3xl text-sm text-zinc-400">
        Comparing brands for your profile…
      </div>
    )
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/25 bg-pink-500/10 px-3 py-1 text-[11px] font-medium text-pink-300">
            <Store className="h-3.5 w-3.5" /> Multi-Brand Size Matrix
          </span>
          <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            One Body, Different Sizes Across Brands
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
            Compare what size to order across <strong>{data.brands.length} brands</strong> — including <strong>Fabindia, Biba, W, Aurelia, Zudio, Max, Westside, Roadster, ONLY, Vero Moda, Zara, H&amp;M</strong> &amp; more — for your{' '}
            <span className="capitalize text-zinc-200">{profile.body_type}</span> profile in{' '}
            <span className="text-zinc-200">{categoryLabel}</span>.
          </p>
        </div>

        {/* Baseline summary chip */}
        <SpotlightCard className="flex items-center gap-5 px-5 py-3.5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Your Baseline
            </div>
            <div className="font-display text-2xl font-bold text-white">
              {data.baseline_us}
            </div>
          </div>
          <div className="h-9 w-px bg-white/10" />
          <div className="text-xs">
            <div className="text-zinc-400">India Size</div>
            <div className="font-mono-num text-sm font-bold text-pink-300">
              {data.baseline_india}
            </div>
          </div>
        </SpotlightCard>
      </div>

      {/* Transparent data note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
        <span>
          <strong className="text-zinc-200">RentTheRunway</strong> &amp;{' '}
          <strong className="text-zinc-200">ModCloth</strong> recommendations come directly from our{' '}
          <span className="text-pink-300">275K+ real review ML model</span>. Other retail brands use calibrated reference size-chart offsets anchored to your predicted baseline size.
        </span>
      </div>

      {/* Search + Region Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {REGION_TABS.map((tab) => {
            const active = regionFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRegionFilter(tab.id)}
                className="relative rounded-full px-4 py-1.5 text-xs font-semibold transition-colors"
              >
                {active && (
                  <motion.span
                    layoutId="brandRegionPill"
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-pink-500 to-violet-500 shadow-[0_0_20px_rgba(236,72,153,0.4)]"
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  />
                )}
                {!active && (
                  <span className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.04]" />
                )}
                <span className={`relative z-10 ${active ? 'text-white' : 'text-zinc-300'}`}>
                  {tab.label}
                </span>
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand or cut…"
            className="w-full rounded-full border border-white/10 bg-[#120D1E] py-2 pl-9 pr-4 text-xs text-white placeholder-zinc-500 outline-none focus:border-pink-400/60"
          />
        </div>
      </div>

      {/* Brand Matrix Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {brands.map((b, idx) => {
          const isUp = b.advice === 'Size Up'
          const isDown = b.advice === 'Size Down'
          const badgeStyle = isUp
            ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
            : isDown
              ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
              : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
          const BadgeIcon = isUp ? ArrowUp : isDown ? ArrowDown : Check
          const markerPct = (b.size_index / 9) * 100
          const basePct = (data.baseline_index / 9) * 100

          return (
            <SpotlightCard
              key={b.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.035 }}
              spotlightColor={`${b.accent}24`}
              className="p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: b.accent, boxShadow: `0 0 10px ${b.accent}` }}
                    />
                    <h3 className="font-display text-lg font-bold text-white">{b.name}</h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}
                    >
                      <BadgeIcon className="h-3 w-3" />
                      {b.advice}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {b.region} · {b.style} ·{' '}
                    <span className={b.data_source.includes('Real') ? 'text-pink-300' : 'text-zinc-500'}>
                      {b.data_source}
                    </span>
                  </p>
                </div>

                {/* Big Size Output */}
                <div className="text-right shrink-0">
                  <div className="font-display text-2xl font-bold leading-none text-white">
                    {b.recommended_india}
                  </div>
                  <div className="font-mono-num mt-1 text-[10px] text-zinc-400">
                    US {b.recommended_us}
                  </div>
                </div>
              </div>

              {/* Visual scale track comparing brand vs baseline */}
              <div className="mt-4 space-y-1.5">
                <div className="relative h-2.5 rounded-full bg-white/[0.06]">
                  {/* Baseline tick */}
                  <div
                    className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-white/40"
                    style={{ left: `${basePct}%` }}
                    title={`Your baseline: ${data.baseline_us}`}
                  />
                  {/* Brand active marker */}
                  <motion.div
                    initial={{ left: `${basePct}%` }}
                    animate={{ left: `${markerPct}%` }}
                    transition={{ type: 'spring', stiffness: 160, damping: 20 }}
                    className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-lg"
                    style={{
                      backgroundColor: b.accent,
                      boxShadow: `0 0 14px ${b.accent}`,
                    }}
                  />
                </div>
                <div className="flex justify-between font-mono-num text-[9px] text-zinc-500">
                  <span>{SCALE_LABELS[0]}</span>
                  <span>S</span>
                  <span>M</span>
                  <span>L</span>
                  <span>XL</span>
                  <span>{SCALE_LABELS[9]}</span>
                </div>
              </div>

              {/* Confidence + Note */}
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <p className="text-[11px] leading-snug text-zinc-400">{b.note}</p>
                <div className="shrink-0 text-right">
                  <div className="font-mono-num text-xs font-bold text-emerald-300">
                    {Math.round(b.fit_confidence * 100)}%
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                    match
                  </div>
                </div>
              </div>
            </SpotlightCard>
          )
        })}
      </div>
    </motion.section>
  )
}
