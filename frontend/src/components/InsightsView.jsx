import { motion } from 'framer-motion'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import { Database, Users, Shirt, Award, Scale, ShieldCheck } from 'lucide-react'
import SpotlightCard from './SpotlightCard'
import AnimatedNumber from './AnimatedNumber'

const CLASS_COLORS = ['#F59E0B', '#EC4899', '#38BDF8']
const CLASS_LABELS = ['Small', 'Fit', 'Large']

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-white/15 bg-[#120D1D]/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-xl">
      <p className="font-semibold text-white">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="font-mono-num mt-0.5 text-zinc-300">
          {p.name}: <span className="font-semibold text-pink-300">{p.value}</span>
        </p>
      ))}
    </div>
  )
}

export default function InsightsView({ stats }) {
  if (!stats) {
    return (
      <div className="glass-panel flex h-72 items-center justify-center rounded-3xl text-sm text-zinc-400">
        Loading real model metrics…
      </div>
    )
  }

  const { dataset, models, feature_importance, calibration_fit_class, slices } = stats
  const bestBal =
    models.find((m) => m.name === 'LightGBM (Balanced)') ||
    models[models.length - 1]
  const bestCal =
    models.find((m) => m.name === 'LightGBM (Calibrated)') || bestBal

  const kpis = [
    {
      label: 'Fit Reviews',
      value: dataset.total_reviews,
      icon: Database,
      sub: 'RentTheRunway + ModCloth',
      accent: 'text-pink-300',
    },
    {
      label: 'Unique Customers',
      value: dataset.total_customers,
      icon: Users,
      sub: 'Group-split (zero leakage)',
      accent: 'text-violet-300',
    },
    {
      label: 'Clothing Items',
      value: dataset.total_items,
      icon: Shirt,
      sub: 'Train-only smoothed bias',
      accent: 'text-sky-300',
    },
    {
      label: 'Best Macro F1',
      value: bestBal.macro_f1 * 100,
      decimals: 1,
      suffix: '%',
      icon: Award,
      sub: `${bestBal.name} (test set)`,
      accent: 'text-emerald-300',
    },
  ]

  // Confusion matrix cell max for heatmap shading
  const cm = bestBal.confusion_matrix || [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const cmRowTotals = cm.map((r) => r.reduce((a, b) => a + b, 0) || 1)

  const modelChartData = models.map((m) => ({
    name: m.name.replace(' (Balanced)', ' Bal').replace(' (Calibrated)', ' Cal'),
    'Macro F1': Number((m.macro_f1 * 100).toFixed(1)),
    Accuracy: Number((m.accuracy * 100).toFixed(1)),
  }))

  const impChartData = (feature_importance || []).slice(0, 10).map((f) => ({
    feature: f.feature.replaceAll('_', ' '),
    importance: Number((f.importance * 100).toFixed(1)),
  }))

  const calChartData = (calibration_fit_class || []).map((c) => ({
    bin: c.bin,
    Predicted: Number((c.predicted * 100).toFixed(1)),
    Actual: Number((c.actual * 100).toFixed(1)),
  }))

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-2">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Zero-Leakage User-Group Evaluation
        </span>
        <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Model Insights & Real Benchmarks
        </h2>
        <p className="max-w-2xl text-sm text-zinc-400">
          Trained on {dataset.total_reviews.toLocaleString()} real fit reviews with strict{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-pink-300">
            GroupShuffleSplit
          </code>{' '}
          by customer ID. Evaluated on Macro F1 instead of raw accuracy due to heavy class imbalance.
        </p>
      </div>

      {/* KPI Bento Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, idx) => {
          const Icon = k.icon
          return (
            <SpotlightCard
              key={k.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{k.label}</span>
                <Icon className={`h-4 w-4 ${k.accent}`} />
              </div>
              <div className="font-display mt-3 text-3xl font-bold text-white">
                <AnimatedNumber
                  value={k.value}
                  decimals={k.decimals || 0}
                  suffix={k.suffix || ''}
                  formatComma={!k.decimals}
                />
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">{k.sub}</p>
            </SpotlightCard>
          )
        })}
      </div>

      {/* Row 2: Class Balance + Model Battle */}
      <div className="grid gap-5 lg:grid-cols-12">
        <SpotlightCard className="p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Scale className="h-4 w-4 text-pink-400" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Why F1 Beats Accuracy
              </h3>
              <p className="text-xs text-zinc-400">
                Real class distribution across combined dataset
              </p>
            </div>
          </div>

          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataset.class_balance} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="pct" name="Share (%)" radius={[10, 10, 0, 0]}>
                  {dataset.class_balance.map((entry, idx) => (
                    <Cell key={entry.key} fill={CLASS_COLORS[idx]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-200">
            A dumb baseline predicting <strong>“Fit”</strong> every time scores{' '}
            <span className="font-mono-num font-bold">
              {(models[0].accuracy * 100).toFixed(1)}%
            </span>{' '}
            accuracy — yet its Macro F1 is only{' '}
            <span className="font-mono-num font-bold">
              {(models[0].macro_f1 * 100).toFixed(1)}%
            </span>{' '}
            because it catches <strong>0%</strong> of wrong sizes!
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-6 lg:col-span-7">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-white">
              Model Battle — Test Set ({dataset.test_rows.toLocaleString()} unseen reviews)
            </h3>
            <p className="text-xs text-zinc-400">
              Macro F1 (magenta) vs Accuracy (slate) across all trained classifiers
            </p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelChartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" stroke="#A1A1AA" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="Macro F1" fill="#EC4899" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Accuracy" fill="rgba(167, 139, 250, 0.42)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>
      </div>

      {/* Row 3: Confusion Matrix + Calibration Curve */}
      <div className="grid gap-5 lg:grid-cols-12">
        <SpotlightCard className="p-6 lg:col-span-6">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Confusion Matrix — {bestBal.name}
              </h3>
              <p className="text-xs text-zinc-400">
                Row-normalized recall across unseen customers
              </p>
            </div>
            <span className="font-mono-num rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] text-emerald-300">
              AUC {bestBal.roc_auc_ovr?.toFixed(3)}
            </span>
          </div>

          <div className="grid grid-cols-[64px_1fr_1fr_1fr] gap-2 text-center text-xs">
            <div />
            {CLASS_LABELS.map((lbl) => (
              <div key={lbl} className="pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Pred {lbl}
              </div>
            ))}
            {cm.map((row, rIdx) => (
              <div key={CLASS_LABELS[rIdx]} className="contents">
                <div className="flex items-center justify-end pr-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {CLASS_LABELS[rIdx]}
                </div>
                {row.map((val, cIdx) => {
                  const pct = (val / cmRowTotals[rIdx]) * 100
                  const isDiag = rIdx === cIdx
                  return (
                    <motion.div
                      key={`${rIdx}-${cIdx}`}
                      whileHover={{ scale: 1.04 }}
                      className="rounded-2xl border border-white/[0.07] p-3 transition-colors"
                      style={{
                        backgroundColor: isDiag
                          ? `rgba(236, 72, 153, ${0.18 + pct / 135})`
                          : `rgba(148, 163, 184, ${0.04 + pct / 220})`,
                      }}
                    >
                      <div className="font-mono-num text-base font-bold text-white">
                        {pct.toFixed(1)}%
                      </div>
                      <div className="font-mono-num mt-0.5 text-[10px] text-zinc-300">
                        {val.toLocaleString()}
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            ))}
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-6 lg:col-span-6">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Probability Calibration (Fit Class)
              </h3>
              <p className="text-xs text-zinc-400">
                When {bestCal.name} says 80% Fit, does it actually fit 80% of the time?
              </p>
            </div>
            <span className="font-mono-num rounded-full border border-pink-500/25 bg-pink-500/10 px-2.5 py-0.5 text-[10px] text-pink-300">
              LogLoss {bestCal.log_loss?.toFixed(3)}
            </span>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={calChartData} margin={{ top: 10, right: 16, left: -14, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="bin" stroke="#71717A" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine y={72} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="Predicted"
                  stroke="#A855F7"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="Actual"
                  stroke="#EC4899"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#EC4899' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>
      </div>

      {/* Row 4: Feature Importance + Body Type Slice */}
      <div className="grid gap-5 lg:grid-cols-12">
        <SpotlightCard className="p-6 lg:col-span-7">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-white">
              Top Feature Drivers (Gain Importance)
            </h3>
            <p className="text-xs text-zinc-400">
              Engineered features{' '}
              <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-pink-300">
                size_vs_expected
              </code>
              ,{' '}
              <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-pink-300">
                size_diff_usual
              </code>
              , and{' '}
              <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-pink-300">
                item_fit_bias
              </code>{' '}
              drive fit accuracy
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={impChartData}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 24, bottom: 0 }}
              >
                <XAxis type="number" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={132}
                  stroke="#D4D4D8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="importance" name="Gain (%)" radius={[0, 8, 8, 0]}>
                  {impChartData.map((_, i) => (
                    <Cell key={i} fill={i < 3 ? '#EC4899' : i < 6 ? '#A855F7' : '#6366F1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-6 lg:col-span-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-white">
              Performance by Body Type
            </h3>
            <p className="text-xs text-zinc-400">Slice-based fairness check on test split</p>
          </div>
          <div className="space-y-2.5">
            {(slices?.by_body_type || []).map((s) => (
              <div key={s.body_type} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize text-zinc-200">{s.body_type}</span>
                  <span className="font-mono-num text-zinc-400">
                    F1 <strong className="text-pink-300">{(s.macro_f1 * 100).toFixed(1)}%</strong> · n={s.count.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${s.macro_f1 * 100}%` }}
                    transition={{ type: 'spring', stiffness: 100, damping: 18 }}
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 to-violet-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </div>
    </motion.section>
  )
}
