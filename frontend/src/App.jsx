import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  Sparkles,
  BarChart3,
  ShoppingBag,
  SlidersHorizontal,
  Ruler,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  X,
  RotateCcw,
  LogIn,
  Bookmark,
  Store,
} from 'lucide-react'
import {
  BODY_TYPES,
  CATEGORIES,
  CUP_SIZES,
  US_SIZES,
  authLogout,
  authMe,
  deleteUserHistory,
  fetchBrandComparison,
  fetchCatalog,
  fetchModelStats,
  fetchPrediction,
  fetchRecommendation,
  fetchUserHistory,
  formatHeightImperial,
  getStoredToken,
  inchesToCm,
  lbsToKg,
  saveUserHistory,
  saveUserProfile,
  setStoredToken,
} from './api'
import SpotlightCard from './components/SpotlightCard'
import AnimatedNumber from './components/AnimatedNumber'
import BodySilhouette from './components/BodySilhouette'
import FitProbabilityBars from './components/FitProbabilityBars'
import SizeScrubber from './components/SizeScrubber'
import ExplainabilityPanel from './components/ExplainabilityPanel'
import CatalogView from './components/CatalogView'
import InsightsView from './components/InsightsView'
import BrandCompareView from './components/BrandCompareView'
import AuthModal from './components/AuthModal'
import HistoryDrawer from './components/HistoryDrawer'

const DEFAULT_PROFILE = {
  height_in: 66,
  weight_lbs: 135,
  bra_band: 34,
  cup_size: 'C',
  body_type: 'hourglass',
  age: 28,
  usual_size_num: 12,
  selected_size_num: 12,
  category_group: 'dress',
  source: 'renttherunway',
  item_id: null,
}

const NAV_TABS = [
  { id: 'predictor', label: 'Predictor', icon: SlidersHorizontal },
  { id: 'brands', label: 'Brands', icon: Store },
  { id: 'catalog', label: 'Catalog', icon: ShoppingBag },
  { id: 'insights', label: 'Model Lab', icon: BarChart3 },
]

export default function App() {
  const [tab, setTab] = useState('predictor')
  const [unit, setUnit] = useState('imperial') // 'imperial' | 'metric'
  const [profile, setProfile] = useState(DEFAULT_PROFILE)
  const [selectedItem, setSelectedItem] = useState(null)

  const [prediction, setPrediction] = useState(null)
  const [recommendation, setRecommendation] = useState(null)
  const [brandComparison, setBrandComparison] = useState(null)
  const [catalog, setCatalog] = useState([])
  const [stats, setStats] = useState(null)
  const [apiOnline, setApiOnline] = useState(true)
  const [loadingPred, setLoadingPred] = useState(false)

  // Auth & Saved Profile / History state
  const [authToken, setAuthToken] = useState(() => getStoredToken())
  const [user, setUser] = useState(null)
  const [history, setHistory] = useState([])
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [toast, setToast] = useState(null)
  const [resultPulse, setResultPulse] = useState(false)

  const abortRef = useRef(null)
  const resultCardRef = useRef(null)

  const showToast = useCallback((msg) => {
    setToast(msg)
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 2800)
  }, [])

  // Restore session if token exists
  useEffect(() => {
    if (!authToken) return
    authMe(authToken)
      .then((res) => {
        setUser(res.user)
        if (res.profile) {
          setProfile((prev) => ({
            ...prev,
            height_in: res.profile.height_in,
            weight_lbs: res.profile.weight_lbs,
            bra_band: res.profile.bra_band,
            cup_size: res.profile.cup_size,
            body_type: res.profile.body_type,
            usual_size_num: res.profile.usual_size_num,
            category_group: res.profile.category_group || prev.category_group,
          }))
          if (res.profile.unit_pref) setUnit(res.profile.unit_pref)
        }
        return fetchUserHistory(authToken)
      })
      .then((hRes) => setHistory(hRes.items || []))
      .catch(() => {
        setStoredToken(null)
        setAuthToken(null)
        setUser(null)
      })
  }, [authToken])

  // Initial metadata fetch
  useEffect(() => {
    Promise.all([fetchCatalog(), fetchModelStats()])
      .then(([catRes, statsRes]) => {
        setCatalog(catRes.items || [])
        setStats(statsRes)
        setApiOnline(true)
      })
      .catch(() => {
        setApiOnline(false)
      })
  }, [])

  // Debounced live prediction & full-size recommendation
  useEffect(() => {
    const timer = setTimeout(() => {
      if (abortRef.current) abortRef.current.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setLoadingPred(true)

      const recPayload = {
        height_in: profile.height_in,
        weight_lbs: profile.weight_lbs,
        bra_band: profile.bra_band,
        cup_size: profile.cup_size,
        body_type: profile.body_type,
        age: profile.age,
        usual_size_num: profile.usual_size_num,
        category_group: profile.category_group,
        source: profile.source,
        item_id: profile.item_id,
      }

      Promise.all([
        fetchPrediction(
          { ...recPayload, selected_size_num: profile.selected_size_num },
          controller.signal
        ),
        fetchRecommendation(recPayload, controller.signal),
        fetchBrandComparison(recPayload, controller.signal),
      ])
        .then(([predRes, recRes, brandRes]) => {
          setPrediction(predRes)
          setRecommendation(recRes)
          setBrandComparison(brandRes)
          setApiOnline(true)
          setLoadingPred(false)
        })
        .catch((err) => {
          if (err.name !== 'AbortError') {
            setApiOnline(false)
            setLoadingPred(false)
          }
        })
    }, 90)

    return () => clearTimeout(timer)
  }, [profile])

  const updateField = useCallback((key, value) => {
    setProfile((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleTryItem = useCallback((item) => {
    setSelectedItem(item)
    setProfile((prev) => ({
      ...prev,
      category_group: item.category_group,
      source: item.source,
      item_id: item.item_id,
    }))
    setTab('predictor')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const clearItem = useCallback(() => {
    setSelectedItem(null)
    setProfile((prev) => ({ ...prev, item_id: null, source: 'renttherunway' }))
  }, [])

  const resetProfile = useCallback(() => {
    setSelectedItem(null)
    setProfile(DEFAULT_PROFILE)
  }, [])

  const handleCheckMyFit = useCallback(() => {
    if (recommendation?.best_size) {
      updateField('selected_size_num', recommendation.best_size.size_num)
      showToast(
        `Best match: ${recommendation.best_size.label} (${Math.round(
          recommendation.best_size.probabilities.fit * 100
        )}% fit)`
      )
    } else {
      showToast('Calculating your best fit size…')
    }
    setResultPulse(true)
    setTimeout(() => setResultPulse(false), 1200)
    if (resultCardRef.current) {
      resultCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [recommendation, updateField, showToast])

  const handleAuthSuccess = useCallback(
    (res) => {
      setStoredToken(res.token)
      setAuthToken(res.token)
      setUser(res.user)
      if (res.profile) {
        setProfile((prev) => ({
          ...prev,
          height_in: res.profile.height_in,
          weight_lbs: res.profile.weight_lbs,
          bra_band: res.profile.bra_band,
          cup_size: res.profile.cup_size,
          body_type: res.profile.body_type,
          usual_size_num: res.profile.usual_size_num,
          category_group: res.profile.category_group || prev.category_group,
        }))
        if (res.profile.unit_pref) setUnit(res.profile.unit_pref)
      }
      fetchUserHistory(res.token)
        .then((h) => setHistory(h.items || []))
        .catch(() => {})
      showToast(`Signed in as ${res.user.name}`)
    },
    [showToast]
  )

  const handleLogout = useCallback(async () => {
    if (authToken) await authLogout(authToken)
    setStoredToken(null)
    setAuthToken(null)
    setUser(null)
    setHistory([])
    setDrawerOpen(false)
    showToast('Logged out successfully')
  }, [authToken, showToast])

  const handleSaveProfile = useCallback(async () => {
    if (!authToken || !user) {
      setAuthModalOpen(true)
      return
    }
    setSavingProfile(true)
    try {
      await saveUserProfile(authToken, {
        height_in: profile.height_in,
        weight_lbs: profile.weight_lbs,
        bra_band: profile.bra_band,
        cup_size: profile.cup_size,
        body_type: profile.body_type,
        usual_size_num: profile.usual_size_num,
        category_group: profile.category_group,
        unit_pref: unit,
      })
      showToast('Measurements synced to your account')
    } catch {
      showToast('Could not save profile right now')
    } finally {
      setSavingProfile(false)
    }
  }, [authToken, user, profile, unit, showToast])

  const handleSaveCurrentFit = useCallback(async () => {
    if (!authToken || !user) {
      setAuthModalOpen(true)
      return
    }
    if (!prediction) return
    try {
      const saved = await saveUserHistory(authToken, {
        item_id: selectedItem?.item_id || null,
        item_name:
          selectedItem?.name ||
          `${profile.category_group.charAt(0).toUpperCase() + profile.category_group.slice(1)} (${prediction.selected_size_label})`,
        category_group: profile.category_group,
        selected_size_num: prediction.selected_size_num,
        selected_size_label: prediction.selected_size_label,
        prob_small: prediction.probabilities.too_small,
        prob_fit: prediction.probabilities.fit,
        prob_large: prediction.probabilities.too_large,
        risk_flag: prediction.risk_flag,
        headline: prediction.headline,
      })
      setHistory((prev) => [saved.item, ...prev])
      showToast('Saved fit to your closet log!')
    } catch {
      showToast('Could not save fit entry')
    }
  }, [authToken, user, prediction, selectedItem, profile.category_group, showToast])

  const handleDeleteHistory = useCallback(
    async (id) => {
      if (!authToken) return
      try {
        await deleteUserHistory(authToken, id)
        setHistory((prev) => prev.filter((item) => item.id !== id))
      } catch {
        showToast('Could not delete entry')
      }
    },
    [authToken, showToast]
  )

  const activeSizeInfo = useMemo(
    () =>
      US_SIZES.find((s) => Math.abs(s.size_num - profile.selected_size_num) < 0.01) ||
      US_SIZES[3],
    [profile.selected_size_num]
  )

  const probs = prediction?.probabilities || { too_small: 0.12, fit: 0.79, too_large: 0.09 }
  const riskFlag = prediction?.risk_flag || 'low'

  // Dynamic ambient mood aura based on real prediction
  const moodColor =
    riskFlag === 'tight_risk'
      ? 'rgba(245, 158, 11, 0.22)'
      : riskFlag === 'loose_risk'
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(236, 72, 153, 0.24)'

  const reviewCount = stats?.dataset?.total_reviews || 275334
  const customerCount = stats?.dataset?.total_customers || 153529
  const itemCount = stats?.dataset?.total_items || 7228

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#07050D] text-zinc-100">
        {/* Background dot/grid & dynamic radial mood aura */}
        <div className="pointer-events-none fixed inset-0 bg-grid-pattern opacity-70" />
        <motion.div
          className="pointer-events-none fixed -top-48 left-1/4 h-[620px] w-[620px] rounded-full blur-[130px]"
          animate={{ backgroundColor: moodColor }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        />
        <motion.div
          className="pointer-events-none fixed right-[-120px] bottom-[-120px] h-[540px] w-[540px] rounded-full bg-violet-700/20 blur-[140px]"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Sticky Floating Glass Navbar */}
        <header className="sticky top-0 z-40 px-4 pt-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between rounded-full border border-white/10 bg-[#0E0A17]/75 px-4 py-2.5 shadow-2xl backdrop-blur-2xl sm:px-5">
            {/* Brand */}
            <button
              type="button"
              onClick={() => setTab('predictor')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-fuchsia-500 to-violet-600 shadow-lg shadow-pink-500/35">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <div className="leading-tight">
                <div className="font-display text-sm font-bold tracking-tight text-white">
                  FitLume<span className="text-pink-400">AI</span>
                </div>
                <div className="hidden text-[10px] tracking-wide text-zinc-400 sm:block">
                  fitlume.ai · Size Intelligence
                </div>
              </div>
            </button>

            {/* Shared-element Tabs */}
            <nav className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-black/30 p-1">
              {NAV_TABS.map((t) => {
                const active = tab === t.id
                const Icon = t.icon
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4"
                  >
                    {active && (
                      <motion.span
                        layoutId="navActivePill"
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-pink-500/90 to-violet-500/90 shadow-[0_0_18px_rgba(236,72,153,0.45)]"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      />
                    )}
                    <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? 'text-white' : 'text-zinc-400'}`} />
                    <span className={`relative z-10 ${active ? 'text-white' : 'text-zinc-300'}`}>
                      {t.label}
                    </span>
                  </button>
                )
              })}
            </nav>

            {/* Right status & Auth button */}
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-300 md:flex">
                <span
                  className={`h-2 w-2 rounded-full ${
                    apiOnline ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-amber-400'
                  }`}
                />
                <span>{apiOnline ? 'LightGBM Live' : 'API Offline'}</span>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-2 rounded-full border border-pink-400/35 bg-pink-500/15 py-1 pl-1 pr-3 text-xs font-semibold text-white transition-colors hover:bg-pink-500/25"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-violet-600 font-display text-[10px] font-bold">
                    {user.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <span className="hidden max-w-[96px] truncate sm:inline">{user.name.split(' ')[0]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:border-pink-400/50 hover:bg-pink-500/20"
                >
                  <LogIn className="h-3.5 w-3.5 text-pink-300" />
                  <span>Login</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:pt-10">
          <AnimatePresence mode="wait">
            {tab === 'predictor' && (
              <motion.div
                key="predictor"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="space-y-7"
              >
                {/* Editorial Hero */}
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                  <div className="max-w-2xl">
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="inline-flex items-center gap-2 rounded-full border border-pink-500/25 bg-pink-500/10 px-3.5 py-1 text-[11px] font-medium text-pink-200"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-pink-400 animate-pulse-glow" />
                      Trained on <AnimatedNumber value={reviewCount} formatComma className="font-semibold text-white" /> real fit reviews
                    </motion.div>

                    <h1 className="font-display mt-4 text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[54px]">
                      Know if it fits{' '}
                      <span className="bg-gradient-to-r from-pink-400 via-fuchsia-400 to-violet-400 bg-clip-text text-transparent">
                        before you order.
                      </span>
                    </h1>

                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                      Adjust your measurements and watch the silhouette morph live while our calibrated LightGBM classifier scores every size as{' '}
                      <span className="text-amber-300">too small</span>,{' '}
                      <span className="text-pink-300">fit</span>, or{' '}
                      <span className="text-sky-300">too large</span>.
                    </p>
                  </div>

                  {/* Mini Hero Stats Trio */}
                  <div className="grid grid-cols-3 gap-3 sm:w-auto">
                    {[
                      { v: reviewCount, lbl: 'Reviews', suffix: '' },
                      { v: customerCount, lbl: 'Customers', suffix: '' },
                      { v: itemCount, lbl: 'Items', suffix: '' },
                    ].map((st) => (
                      <div
                        key={st.lbl}
                        className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-center backdrop-blur-md"
                      >
                        <div className="font-display text-lg font-bold text-white sm:text-xl">
                          <AnimatedNumber value={Math.round(st.v / 100) / 10} decimals={1} suffix="K" />
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                          {st.lbl}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Selected catalog item banner */}
                <AnimatePresence>
                  {selectedItem && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-400/30 bg-gradient-to-r from-pink-500/15 via-violet-500/10 to-transparent px-4 py-3 text-xs">
                        <div className="flex items-center gap-3">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: selectedItem.accent_from }}
                          />
                          <div>
                            <span className="font-semibold text-white">{selectedItem.name}</span>
                            <span className="mx-2 text-zinc-500">·</span>
                            <span className="text-pink-200">{selectedItem.sizing_tendency}</span>
                            <span className="mx-2 text-zinc-500">·</span>
                            <span className="font-mono-num text-zinc-300">
                              {selectedItem.reviews.toLocaleString()} real reviews ({Math.round(selectedItem.fit_rate * 100)}% fit)
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={clearItem}
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/15"
                        >
                          <X className="h-3 w-3" /> Clear Item
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Main 3-Column Interactive Studio */}
                <div className="grid gap-5 lg:grid-cols-12">
                  {/* LEFT: Body Measurement Controls */}
                  <SpotlightCard className="p-5 sm:p-6 lg:col-span-4">
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Ruler className="h-4 w-4 text-pink-400" />
                        <h2 className="font-display text-base font-semibold text-white">
                          Your Profile
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Unit toggle */}
                        <div className="flex rounded-full border border-white/10 bg-black/35 p-0.5 text-[10px] font-semibold">
                          {['imperial', 'metric'].map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => setUnit(u)}
                              className={`relative rounded-full px-2.5 py-1 transition-colors ${
                                unit === u ? 'text-white' : 'text-zinc-400'
                              }`}
                            >
                              {unit === u && (
                                <motion.span
                                  layoutId="unitPill"
                                  className="absolute inset-0 rounded-full bg-pink-500/80"
                                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                                />
                              )}
                              <span className="relative z-10">
                                {u === 'imperial' ? 'ft/lb' : 'cm/kg'}
                              </span>
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={resetProfile}
                          title="Reset defaults"
                          className="rounded-full border border-white/10 bg-white/[0.04] p-1.5 text-zinc-400 transition-colors hover:text-white"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {/* Height slider */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-400">Height</span>
                          <span className="font-mono-num font-semibold text-white">
                            {unit === 'imperial'
                              ? formatHeightImperial(profile.height_in)
                              : `${inchesToCm(profile.height_in)} cm`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={56}
                          max={74}
                          step={1}
                          value={profile.height_in}
                          onChange={(e) => updateField('height_in', Number(e.target.value))}
                          className="fit-slider"
                        />
                      </div>

                      {/* Weight slider */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-400">Weight</span>
                          <span className="font-mono-num font-semibold text-white">
                            {unit === 'imperial'
                              ? `${profile.weight_lbs} lbs`
                              : `${lbsToKg(profile.weight_lbs)} kg`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={88}
                          max={245}
                          step={1}
                          value={profile.weight_lbs}
                          onChange={(e) => updateField('weight_lbs', Number(e.target.value))}
                          className="fit-slider"
                        />
                      </div>

                      {/* Bra band slider */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-400">Bust Band</span>
                          <span className="font-mono-num font-semibold text-white">
                            {profile.bra_band}{profile.cup_size}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={28}
                          max={46}
                          step={2}
                          value={profile.bra_band}
                          onChange={(e) => updateField('bra_band', Number(e.target.value))}
                          className="fit-slider"
                        />
                      </div>

                      {/* Cup pills */}
                      <div className="space-y-2">
                        <span className="text-xs text-zinc-400">Cup Size</span>
                        <div className="flex flex-wrap gap-1.5">
                          {CUP_SIZES.map((cup) => {
                            const active = profile.cup_size === cup
                            return (
                              <button
                                key={cup}
                                type="button"
                                onClick={() => updateField('cup_size', cup)}
                                className={`rounded-xl px-2.5 py-1 font-mono-num text-[11px] font-semibold transition-all ${
                                  active
                                    ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-[0_0_16px_rgba(236,72,153,0.45)]'
                                    : 'border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                                }`}
                              >
                                {cup}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Body Type selector */}
                      <div className="space-y-2">
                        <span className="text-xs text-zinc-400">Body Type</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {BODY_TYPES.map((bt) => {
                            const active = profile.body_type === bt.id
                            return (
                              <button
                                key={bt.id}
                                type="button"
                                onClick={() => updateField('body_type', bt.id)}
                                className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                                  active
                                    ? 'border-pink-400/60 bg-pink-500/15 text-white'
                                    : 'border-white/[0.07] bg-white/[0.025] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                                }`}
                              >
                                <div className="text-[11px] font-semibold">{bt.label}</div>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Usual size dropdown */}
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1.5">
                          <span className="text-xs text-zinc-400">Usual Size</span>
                          <select
                            value={profile.usual_size_num ?? ''}
                            onChange={(e) =>
                              updateField(
                                'usual_size_num',
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                            className="w-full rounded-xl border border-white/10 bg-[#140F20] px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-pink-400/60"
                          >
                            <option value="">Not sure</option>
                            {US_SIZES.map((s) => (
                              <option key={s.size_num} value={s.size_num}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1.5">
                          <span className="text-xs text-zinc-400">Category</span>
                          <select
                            value={profile.category_group}
                            onChange={(e) => {
                              setSelectedItem(null)
                              setProfile((p) => ({
                                ...p,
                                item_id: null,
                                category_group: e.target.value,
                              }))
                            }}
                            className="w-full rounded-xl border border-white/10 bg-[#140F20] px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-pink-400/60"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {/* Clear Primary Action CTA so first-time users never feel stuck */}
                      <div className="pt-1 space-y-1.5">
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.015 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={handleCheckMyFit}
                          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-500 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(236,72,153,0.4)] transition-shadow hover:shadow-[0_0_32px_rgba(236,72,153,0.6)]"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>Check My Best Fit</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </motion.button>
                        <p className="text-center text-[10px] text-zinc-500">
                          Updates live as you drag · click to jump to your best size
                        </p>
                      </div>
                    </div>
                  </SpotlightCard>

                  {/* CENTER: Live Morphing Silhouette */}
                  <SpotlightCard
                    className="flex flex-col items-center justify-between p-5 sm:p-6 lg:col-span-4"
                    spotlightColor={moodColor}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-widest text-zinc-400">
                        Live Fit Twin
                      </span>
                      <span className="font-mono-num text-[11px] text-zinc-400">
                        BMI {prediction?.bmi?.toFixed(1) ?? '21.8'}
                      </span>
                    </div>

                    <div className="my-2 w-full">
                      <BodySilhouette
                        heightIn={profile.height_in}
                        weightLbs={profile.weight_lbs}
                        braBand={profile.bra_band}
                        cupSize={profile.cup_size}
                        bodyType={profile.body_type}
                        categoryGroup={profile.category_group}
                        probabilities={probs}
                        sizeVsExpected={prediction?.size_vs_expected ?? 0}
                        selectedSizeLabel={activeSizeInfo.label}
                        riskFlag={riskFlag}
                      />
                    </div>

                    <div className="grid w-full grid-cols-2 gap-2.5">
                      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-center">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                          Body Match Index
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-bold text-white">
                          {prediction?.expected_size_num?.toFixed(1) ?? '12.0'}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-center">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                          Selected Index
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-bold text-pink-300">
                          {profile.selected_size_num.toFixed(1)}
                        </div>
                      </div>
                    </div>
                  </SpotlightCard>

                  {/* RIGHT: Prediction Card (Screenshot-inspired + Elevated!) */}
                  <div ref={resultCardRef} className="lg:col-span-4">
                  <SpotlightCard
                    className={`flex h-full flex-col justify-between p-5 transition-all duration-500 sm:p-6 ${
                      resultPulse
                        ? 'ring-2 ring-pink-400 shadow-[0_0_45px_rgba(236,72,153,0.45)]'
                        : ''
                    }`}
                    spotlightColor={moodColor}
                  >
                    <div className="space-y-5">
                      {/* Risk / verdict badge */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                            riskFlag === 'tight_risk'
                              ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                              : riskFlag === 'loose_risk'
                                ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                                : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          }`}
                        >
                          {riskFlag === 'low' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          {riskFlag === 'tight_risk'
                            ? 'Snug Fit Risk'
                            : riskFlag === 'loose_risk'
                              ? 'Runs Loose Risk'
                              : 'High Fit Confidence'}
                        </span>
                        {loadingPred && (
                          <span className="h-2 w-2 rounded-full bg-pink-400 animate-ping" />
                        )}
                        <button
                          type="button"
                          onClick={handleSaveCurrentFit}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-pink-400/50 hover:bg-pink-500/15 hover:text-pink-200"
                        >
                          <Bookmark className="h-3 w-3" />
                          <span>Save Fit</span>
                        </button>
                      </div>

                      {/* Signature Probability Bars */}
                      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0813]/75 p-4">
                        <FitProbabilityBars
                          probabilities={probs}
                          title={`Size ${activeSizeInfo.short} ${profile.category_group.charAt(0).toUpperCase() + profile.category_group.slice(1)}`}
                          subtitle={
                            selectedItem
                              ? selectedItem.name
                              : 'calibrated LightGBM classification'
                          }
                        />
                      </div>

                      {/* Verdict Headline */}
                      <div className="space-y-1.5">
                        <h3 className="font-display text-lg font-bold leading-snug text-white">
                          {prediction?.headline || 'Strong match — calculating fit…'}
                        </h3>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          {prediction?.sizing_tip || 'Adjust measurements or try adjacent sizes below.'}
                        </p>
                      </div>
                    </div>

                    {/* Best recommended size CTA */}
                    {recommendation?.best_size && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => updateField('selected_size_num', recommendation.best_size.size_num)}
                        className="mt-6 flex w-full items-center justify-between rounded-2xl border border-pink-400/40 bg-gradient-to-r from-pink-500/25 via-fuchsia-500/20 to-violet-500/25 px-4 py-3 text-left transition-shadow hover:shadow-[0_0_28px_rgba(236,72,153,0.3)]"
                      >
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-pink-300">
                            Recommended Best Size
                          </div>
                          <div className="font-display text-lg font-bold text-white">
                            {recommendation.best_size.label}{' '}
                            <span className="font-mono-num text-sm font-medium text-pink-200">
                              · {Math.round(recommendation.best_size.probabilities.fit * 100)}% fit
                            </span>
                          </div>
                        </div>
                        <ArrowUpRight className="h-5 w-5 text-pink-300" />
                      </motion.button>
                    )}
                  </SpotlightCard>
                  </div>
                </div>

                {/* Full-width Size Scrubber */}
                <SpotlightCard className="p-5 sm:p-6">
                  <SizeScrubber
                    sizes={recommendation?.sizes || US_SIZES.map((s) => ({ ...s, probabilities: probs, is_best: false }))}
                    selectedSizeNum={profile.selected_size_num}
                    onSelect={(sn) => updateField('selected_size_num', sn)}
                  />
                </SpotlightCard>

                {/* Full-width Explainability + Quick Browse CTA */}
                <div className="grid gap-5 lg:grid-cols-12">
                  <SpotlightCard className="p-5 sm:p-6 lg:col-span-8">
                    <ExplainabilityPanel factors={prediction?.factors || []} />
                  </SpotlightCard>

                  <SpotlightCard className="flex flex-col justify-between p-6 lg:col-span-4">
                    <div className="space-y-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-300">
                        Explore More
                      </span>
                      <h3 className="font-display text-xl font-bold text-white">
                        Try Real Catalog Items & Model Benchmarks
                      </h3>
                      <p className="text-xs leading-relaxed text-zinc-400">
                        Switch to <strong>Catalog</strong> to test dresses, gowns, and tops that historically run small or large — or open <strong>Model Lab</strong> to inspect confusion matrices, calibration curves, and F1 vs accuracy scores.
                      </p>
                    </div>
                    <div className="mt-6 flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTab('catalog')}
                        className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-violet-500 py-2.5 text-xs font-semibold text-white shadow-lg shadow-pink-500/30 transition-transform hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <ShoppingBag className="h-4 w-4" /> Browse Real Catalog
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('insights')}
                        className="flex items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.09]"
                      >
                        <BarChart3 className="h-4 w-4" /> Inspect Model Lab
                      </button>
                    </div>
                  </SpotlightCard>
                </div>
              </motion.div>
            )}

            {tab === 'brands' && (
              <BrandCompareView
                key="brands"
                data={brandComparison}
                profile={profile}
                categoryLabel={
                  CATEGORIES.find((c) => c.id === profile.category_group)?.label || 'Dress'
                }
              />
            )}

            {tab === 'catalog' && (
              <CatalogView
                key="catalog"
                items={catalog}
                selectedItemId={profile.item_id}
                onTryItem={handleTryItem}
              />
            )}

            {tab === 'insights' && <InsightsView key="insights" stats={stats} />}
          </AnimatePresence>
        </main>

        {/* Auth Modal & Saved History Drawer */}
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={handleAuthSuccess}
        />
        <HistoryDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          user={user}
          history={history}
          onDeleteEntry={handleDeleteHistory}
          onLogout={handleLogout}
          onSaveProfile={handleSaveProfile}
          savingProfile={savingProfile}
        />

        {/* Subtle Floating Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-pink-400/35 bg-[#150F24]/95 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clean Footer */}
        <footer className="relative z-10 border-t border-white/[0.06] py-6 text-center text-xs text-zinc-500">
          FitLume AI (fitlume.ai) · Powered by UCSD RentTheRunway + ModCloth Fit Dataset ({reviewCount.toLocaleString()} reviews) · FastAPI + LightGBM + React + Framer Motion
        </footer>
      </div>
    </MotionConfig>
  )
}
