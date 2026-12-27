import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Star, Sparkles } from 'lucide-react'
import SpotlightCard from './SpotlightCard'

const FILTER_TABS = ['all', 'dress', 'gown', 'top', 'jumpsuit', 'skirt', 'outerwear', 'bottom']

function GarmentIcon({ category, from, to }) {
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24 drop-shadow-[0_12px_24px_rgba(236,72,153,0.28)]">
      <defs>
        <linearGradient id={`g-${category}-${from.slice(1)}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={from} stopOpacity="0.92" />
          <stop offset="100%" stopColor={to} stopOpacity="0.72" />
        </linearGradient>
      </defs>
      {category === 'gown' && (
        <path
          d="M44 18 L76 18 L72 42 L94 106 L26 106 L48 42 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'dress' && (
        <path
          d="M42 22 L78 22 L72 48 L88 96 L32 96 L48 48 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'top' && (
        <path
          d="M36 28 L50 22 Q60 32 70 22 L84 28 L98 52 L82 60 L76 48 L76 92 L44 92 L44 48 L38 60 L22 52 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'jumpsuit' && (
        <path
          d="M43 20 L77 20 L74 48 L84 102 L64 102 L60 64 L56 102 L36 102 L46 48 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'outerwear' && (
        <path
          d="M34 24 L50 20 L60 44 L70 20 L86 24 L98 62 L84 68 L78 52 L78 96 L42 96 L42 52 L36 68 L22 62 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'skirt' && (
        <path
          d="M40 28 L80 28 L94 94 L26 94 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
      {category === 'bottom' && (
        <path
          d="M36 24 L84 24 L88 100 L64 100 L60 56 L56 100 L32 100 Z"
          fill={`url(#g-${category}-${from.slice(1)})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      )}
    </svg>
  )
}

export default function CatalogView({ items = [], selectedItemId, onTryItem }) {
  const [filter, setFilter] = useState('all')

  const filtered = useMemo(() => {
    if (filter === 'all') return items
    return items.filter((i) => i.category_group === filter)
  }, [items, filter])

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35 }}
      className="space-y-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/25 bg-pink-500/10 px-3 py-1 text-[11px] font-medium text-pink-300">
            <Sparkles className="h-3.5 w-3.5" /> Real Items from 275K+ Reviews
          </span>
          <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Check Fit on Real Pieces
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
            Every card carries actual historical fit rates and item-level sizing bias computed from the training split. Pick any piece to launch it inside the live predictor.
          </p>
        </div>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className="relative rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors"
            >
              {active && (
                <motion.span
                  layoutId="catalogFilterPill"
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-pink-500 to-violet-500 shadow-[0_0_20px_rgba(236,72,153,0.4)]"
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                />
              )}
              {!active && (
                <span className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.04]" />
              )}
              <span className={`relative z-10 ${active ? 'text-white' : 'text-zinc-300'}`}>
                {tab}
              </span>
            </button>
          )
        })}
      </div>

      {/* Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item, i) => {
          const isSelected = selectedItemId === item.item_id
          const tendencyColor =
            item.sizing_tendency === 'Runs Small'
              ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
              : item.sizing_tendency === 'Runs Large'
                ? 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'

          return (
            <SpotlightCard
              key={item.item_id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.035, duration: 0.32 }}
              spotlightColor={`${item.accent_from}28`}
              className={`group flex flex-col p-5 transition-transform duration-300 hover:-translate-y-1 ${
                isSelected ? 'ring-2 ring-pink-500/70' : ''
              }`}
            >
              {/* Visual header */}
              <div
                className="relative flex h-36 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08]"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${item.accent_from}2b 0%, ${item.accent_to}12 52%, rgba(9,6,16,0.92) 100%)`,
                }}
              >
                <div className="transition-transform duration-500 group-hover:scale-110">
                  <GarmentIcon
                    category={item.category_group}
                    from={item.accent_from}
                    to={item.accent_to}
                  />
                </div>
                <span
                  className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${tendencyColor}`}
                >
                  {item.sizing_tendency}
                </span>
                <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full border border-white/10 bg-black/45 px-2 py-0.5 text-[10px] font-mono-num text-zinc-200 backdrop-blur-md">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {item.avg_rating}
                </span>
              </div>

              {/* Meta */}
              <div className="mt-4 flex-1 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {item.name}
                    </h3>
                    <p className="text-[11px] capitalize text-zinc-400">
                      {item.source === 'renttherunway' ? 'RentTheRunway' : 'ModCloth'} · {item.raw_category}
                    </p>
                  </div>
                  <span className="font-mono-num text-[11px] text-zinc-400">
                    {item.reviews.toLocaleString()} reviews
                  </span>
                </div>

                {/* Real mini fit bar */}
                <div className="space-y-1">
                  <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="bg-amber-400"
                      style={{ width: `${item.small_rate * 100}%` }}
                      title={`Small: ${Math.round(item.small_rate * 100)}%`}
                    />
                    <div
                      className="bg-gradient-to-r from-pink-500 to-fuchsia-400"
                      style={{ width: `${item.fit_rate * 100}%` }}
                      title={`Fit: ${Math.round(item.fit_rate * 100)}%`}
                    />
                    <div
                      className="bg-sky-400"
                      style={{ width: `${item.large_rate * 100}%` }}
                      title={`Large: ${Math.round(item.large_rate * 100)}%`}
                    />
                  </div>
                  <div className="flex justify-between font-mono-num text-[10px]">
                    <span className="text-amber-300/90">S {Math.round(item.small_rate * 100)}%</span>
                    <span className="font-semibold text-pink-300">Fit {Math.round(item.fit_rate * 100)}%</span>
                    <span className="text-sky-300/90">L {Math.round(item.large_rate * 100)}%</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onTryItem(item)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition-all hover:border-pink-400/50 hover:bg-gradient-to-r hover:from-pink-500/80 hover:to-violet-500/80 active:scale-[0.98]"
              >
                Check My Fit
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </SpotlightCard>
          )
        })}
      </div>
    </motion.section>
  )
}
