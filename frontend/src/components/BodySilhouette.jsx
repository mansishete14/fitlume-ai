import { motion } from 'framer-motion'

const BODY_SHAPES = {
  hourglass: { sh: 1.04, bust: 1.08, waist: 0.72, hip: 1.1 },
  pear: { sh: 0.9, bust: 0.92, waist: 0.78, hip: 1.2 },
  athletic: { sh: 1.12, bust: 0.98, waist: 0.88, hip: 0.94 },
  petite: { sh: 0.92, bust: 0.93, waist: 0.8, hip: 0.94 },
  'full bust': { sh: 1.06, bust: 1.2, waist: 0.82, hip: 0.98 },
  'straight & narrow': { sh: 0.96, bust: 0.9, waist: 0.88, hip: 0.92 },
  apple: { sh: 1.04, bust: 1.1, waist: 1.05, hip: 0.96 },
  unknown: { sh: 1.0, bust: 1.0, waist: 0.82, hip: 1.0 },
}

const CUP_OFFSET = {
  AA: -0.06,
  A: -0.03,
  B: 0,
  C: 0.04,
  D: 0.08,
  DD: 0.12,
  DDD: 0.16,
  G: 0.2,
  H: 0.24,
}

export default function BodySilhouette({
  heightIn = 66,
  weightLbs = 135,
  braBand = 34,
  cupSize = 'C',
  bodyType = 'hourglass',
  categoryGroup = 'dress',
  probabilities = { too_small: 0.12, fit: 0.79, too_large: 0.09 },
  sizeVsExpected = 0,
  selectedSizeLabel = 'M (6)',
  riskFlag = 'low',
}) {
  // Normalize physical sliders smoothly into SVG geometry
  const hScale = Math.max(0.84, Math.min(1.08, (heightIn - 52) / 26 * 0.24 + 0.84))
  const wScale = Math.max(0.76, Math.min(1.42, (weightLbs - 80) / 170 * 0.56 + 0.8))
  const bandScale = Math.max(0.88, Math.min(1.22, (braBand - 28) / 20 * 0.34 + 0.88))
  const cupBonus = CUP_OFFSET[cupSize] ?? 0.04
  const shape = BODY_SHAPES[bodyType] || BODY_SHAPES.hourglass

  const cx = 130
  const footY = 338
  const headCenterY = footY - 270 * hScale
  const shoulderY = headCenterY + 34 * hScale
  const bustY = shoulderY + 34 * hScale
  const waistY = bustY + 46 * hScale
  const hipY = waistY + 42 * hScale
  const hemY =
    categoryGroup === 'gown'
      ? footY - 12
      : categoryGroup === 'top'
        ? waistY + 26 * hScale
        : categoryGroup === 'bottom' || categoryGroup === 'skirt'
          ? hipY + 72 * hScale
          : categoryGroup === 'jumpsuit'
            ? footY - 18
            : hipY + 62 * hScale

  const shW = 36 * shape.sh * (0.9 + (wScale - 0.8) * 0.28)
  const bustW = 32 * shape.bust * bandScale * (1 + cupBonus) * (0.86 + (wScale - 0.8) * 0.42)
  const waistW = 24 * shape.waist * (0.8 + (wScale - 0.8) * 0.65)
  const hipW = 34 * shape.hip * (0.82 + (wScale - 0.8) * 0.55)

  // Garment ease reacts visually to sizeVsExpected!
  const easePx = Math.max(-5, Math.min(18, sizeVsExpected * 1.45 + 3))
  const gBustW = Math.max(22, bustW + easePx * 0.9)
  const gWaistW = Math.max(18, waistW + easePx * 1.05)
  const gHipW = Math.max(24, hipW + easePx * 1.15)
  const hemFlare =
    categoryGroup === 'gown'
      ? 24
      : categoryGroup === 'dress' || categoryGroup === 'skirt'
        ? 14
        : categoryGroup === 'jumpsuit' || categoryGroup === 'bottom'
          ? 2
          : 4

  const bodyPath = [
    `M ${cx - 8} ${headCenterY + 18}`,
    `L ${cx - shW} ${shoulderY}`,
    `C ${cx - shW - 3} ${shoulderY + 18}, ${cx - bustW - 2} ${bustY - 12}, ${cx - bustW} ${bustY}`,
    `C ${cx - bustW + 2} ${bustY + 24}, ${cx - waistW - 2} ${waistY - 16}, ${cx - waistW} ${waistY}`,
    `C ${cx - waistW + 2} ${waistY + 20}, ${cx - hipW - 2} ${hipY - 18}, ${cx - hipW} ${hipY}`,
    `C ${cx - hipW + 2} ${hipY + 34}, ${cx - 22} ${footY - 56}, ${cx - 17} ${footY - 4}`,
    `L ${cx - 4} ${footY - 4}`,
    `L ${cx - 3} ${hipY + 24}`,
    `L ${cx + 3} ${hipY + 24}`,
    `L ${cx + 4} ${footY - 4}`,
    `L ${cx + 17} ${footY - 4}`,
    `C ${cx + 22} ${footY - 56}, ${cx + hipW - 2} ${hipY + 34}, ${cx + hipW} ${hipY}`,
    `C ${cx + hipW + 2} ${hipY - 18}, ${cx + waistW - 2} ${waistY + 20}, ${cx + waistW} ${waistY}`,
    `C ${cx + waistW + 2} ${waistY - 16}, ${cx + bustW - 2} ${bustY + 24}, ${cx + bustW} ${bustY}`,
    `C ${cx + bustW + 2} ${bustY - 12}, ${cx + shW + 3} ${shoulderY + 18}, ${cx + shW} ${shoulderY}`,
    `L ${cx + 8} ${headCenterY + 18}`,
    'Z',
  ].join(' ')

  const garmentTopY = categoryGroup === 'bottom' || categoryGroup === 'skirt' ? waistY - 4 : shoulderY + 3
  const garmentPath =
    categoryGroup === 'bottom' || categoryGroup === 'skirt'
      ? [
          `M ${cx - gWaistW} ${garmentTopY}`,
          `C ${cx - gWaistW - 2} ${waistY + 18}, ${cx - gHipW - 2} ${hipY - 16}, ${cx - gHipW} ${hipY}`,
          `L ${cx - gHipW - hemFlare} ${hemY}`,
          `L ${cx + gHipW + hemFlare} ${hemY}`,
          `L ${cx + gHipW} ${hipY}`,
          `C ${cx + gHipW + 2} ${hipY - 16}, ${cx + gWaistW + 2} ${waistY + 18}, ${cx + gWaistW} ${garmentTopY}`,
          'Z',
        ].join(' ')
      : [
          `M ${cx - shW + 4} ${garmentTopY}`,
          `C ${cx - gBustW - 4} ${bustY - 14}, ${cx - gBustW - 2} ${bustY + 16}, ${cx - gWaistW - 1} ${waistY}`,
          `C ${cx - gWaistW - 2} ${waistY + 20}, ${cx - gHipW - 2} ${hipY - 14}, ${cx - gHipW} ${hipY}`,
          `L ${cx - gHipW - hemFlare} ${hemY}`,
          `L ${cx + gHipW + hemFlare} ${hemY}`,
          `L ${cx + gHipW} ${hipY}`,
          `C ${cx + gHipW + 2} ${hipY - 14}, ${cx + gWaistW + 2} ${waistY + 20}, ${cx + gWaistW + 1} ${waistY}`,
          `C ${cx + gBustW + 2} ${bustY + 16}, ${cx + gBustW + 4} ${bustY - 14}, ${cx + shW - 4} ${garmentTopY}`,
          `Q ${cx} ${garmentTopY + 14}, ${cx - shW + 4} ${garmentTopY}`,
          'Z',
        ].join(' ')

  const isTight = riskFlag === 'tight_risk' || probabilities.too_small > 0.3
  const isLoose = riskFlag === 'loose_risk' || probabilities.too_large > 0.3
  const accentStroke = isTight ? '#F59E0B' : isLoose ? '#38BDF8' : '#EC4899'
  const accentFill = isTight
    ? 'rgba(245, 158, 11, 0.22)'
    : isLoose
      ? 'rgba(56, 189, 248, 0.20)'
      : 'rgba(236, 72, 153, 0.22)'

  const zoneStatus = isTight ? 'Snug Zone' : isLoose ? 'Relaxed Ease' : 'Ideal Drape'

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Live status pill */}
      <div className="mb-2 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium tracking-wide text-zinc-200">
        <span
          className="h-2 w-2 rounded-full animate-pulse-glow"
          style={{ backgroundColor: accentStroke, boxShadow: `0 0 12px ${accentStroke}` }}
        />
        <span>{selectedSizeLabel}</span>
        <span className="text-zinc-500">·</span>
        <span style={{ color: accentStroke }}>{zoneStatus}</span>
      </div>

      <svg
        viewBox="0 0 260 360"
        className="w-full max-w-[260px] overflow-visible select-none"
        role="img"
        aria-label="Live morphing body and garment fit silhouette"
      >
        <defs>
          <radialGradient id="silAura" cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor={accentStroke} stopOpacity="0.30" />
            <stop offset="70%" stopColor="#7C3AED" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#07050D" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="garmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentStroke} stopOpacity="0.46" />
            <stop offset="55%" stopColor="#A855F7" stopOpacity="0.24" />
            <stop offset="100%" stopColor={accentStroke} stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <filter id="glowLine" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ambient mood halo */}
        <motion.circle
          cx={cx}
          cy={185}
          r={118}
          fill="url(#silAura)"
          animate={{ r: isTight ? 108 : isLoose ? 130 : 120 }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
        />

        {/* Editorial measurement axis */}
        <line x1={cx} y1={18} x2={cx} y2={346} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" />
        <ellipse cx={cx} cy={footY + 3} rx={58} ry={8} fill="rgba(255,255,255,0.05)" />

        {/* Head */}
        <motion.circle
          cx={cx}
          r={16}
          fill="url(#bodyGrad)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={1.1}
          animate={{ cy: headCenterY }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />

        {/* Morphing Body Silhouette */}
        <motion.path
          fill="url(#bodyGrad)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={1.1}
          animate={{ d: bodyPath }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />

        {/* Morphing Garment Overlay */}
        <motion.path
          fill="url(#garmentGrad)"
          stroke={accentStroke}
          strokeWidth={1.7}
          filter="url(#glowLine)"
          animate={{ d: garmentPath, fillOpacity: 0.9 }}
          transition={{ type: 'spring', stiffness: 130, damping: 19 }}
        />

        {/* Tension/Drape measurement indicator lines (Bust, Waist, Hips) */}
        {[
          { y: bustY, w: gBustW, label: 'BUST', right: true },
          { y: waistY, w: gWaistW, label: 'WAIST', right: false },
          { y: hipY, w: gHipW, label: 'HIPS', right: true },
        ].map((z) => (
          <motion.g
            key={z.label}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          >
            <motion.line
              animate={{
                x1: cx - z.w - 4,
                x2: cx + z.w + 4,
                y1: z.y,
                y2: z.y,
              }}
              transition={{ type: 'spring', stiffness: 125, damping: 19 }}
              stroke={accentStroke}
              strokeOpacity={0.7}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <motion.circle
              animate={{ cx: cx + (z.right ? z.w + 6 : -z.w - 6), cy: z.y }}
              transition={{ type: 'spring', stiffness: 125, damping: 19 }}
              r={3}
              fill={accentStroke}
            />
            <motion.text
              animate={{
                x: cx + (z.right ? z.w + 13 : -z.w - 13),
                y: z.y + 3,
              }}
              transition={{ type: 'spring', stiffness: 125, damping: 19 }}
              textAnchor={z.right ? 'start' : 'end'}
              className="fill-zinc-400 font-mono text-[8.5px] tracking-widest"
            >
              {z.label}
            </motion.text>
          </motion.g>
        ))}

        {/* Small floating delta chip */}
        <motion.g
          animate={{ y: isTight ? -2 : 0 }}
          transition={{ type: 'spring', stiffness: 150, damping: 16 }}
        >
          <rect
            x={cx - 46}
            y={342}
            width={92}
            height={17}
            rx={8.5}
            fill={accentFill}
            stroke={accentStroke}
            strokeOpacity={0.55}
            strokeWidth={0.8}
          />
          <text
            x={cx}
            y={353.5}
            textAnchor="middle"
            fill="#fff"
            className="font-mono text-[8.5px] font-semibold tracking-wider"
          >
            {`EASE ${sizeVsExpected >= 0 ? '+' : ''}${sizeVsExpected.toFixed(1)} PTS`}
          </text>
        </motion.g>
      </svg>

      {/* Quick legend */}
      <div className="mt-1 flex items-center gap-4 text-[10px] text-zinc-500">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Snug
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-pink-500" /> Ideal Fit
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" /> Relaxed
        </span>
      </div>
    </div>
  )
}
