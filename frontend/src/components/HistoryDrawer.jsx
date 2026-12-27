import { AnimatePresence, motion } from 'framer-motion'
import { X, LogOut, Bookmark, Trash2, UserCheck, Clock } from 'lucide-react'

export default function HistoryDrawer({
  isOpen,
  onClose,
  user,
  history = [],
  onDeleteEntry,
  onLogout,
  onSaveProfile,
  savingProfile,
}) {
  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
        >
          <motion.aside
            key="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#0D0917]/95 p-6 shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600 font-display text-sm font-bold text-white shadow-lg shadow-pink-500/35">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-bold text-white">
                    {user?.name}
                  </h3>
                  <p className="truncate text-xs text-zinc-400">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account drawer"
                className="rounded-full border border-white/10 bg-white/[0.04] p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Save Profile Action */}
            <button
              type="button"
              onClick={onSaveProfile}
              disabled={savingProfile}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-pink-400/40 bg-gradient-to-r from-pink-500/20 to-violet-500/20 py-2.5 text-xs font-semibold text-pink-200 transition-colors hover:from-pink-500/35 hover:to-violet-500/35 disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              {savingProfile ? 'Saving Profile…' : 'Sync Current Measurements'}
            </button>

            {/* Saved History */}
            <div className="mt-6 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-zinc-400">
                <Bookmark className="h-3.5 w-3.5 text-pink-400" />
                Saved Fits ({history.length})
              </span>
            </div>

            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5 text-center text-xs text-zinc-400">
                  No saved predictions yet. Click <strong>Save Fit</strong> on any prediction to build your closet log.
                </div>
              ) : (
                history.map((h) => (
                  <motion.div
                    key={h.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">
                          {h.item_name || `Custom ${h.category_group}`}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-400">
                          <span className="font-mono-num text-pink-300">
                            {h.selected_size_label}
                          </span>
                          <span>·</span>
                          <Clock className="h-3 w-3" />
                          <span>{new Date(h.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(h.id)}
                        aria-label="Delete saved fit"
                        className="rounded-lg p-1 text-zinc-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="bg-amber-400"
                        style={{ width: `${h.prob_small * 100}%` }}
                      />
                      <div
                        className="bg-pink-500"
                        style={{ width: `${h.prob_fit * 100}%` }}
                      />
                      <div
                        className="bg-sky-400"
                        style={{ width: `${h.prob_large * 100}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono-num text-[10px]">
                      <span className="text-amber-300/90">S {Math.round(h.prob_small * 100)}%</span>
                      <span className="font-semibold text-pink-300">Fit {Math.round(h.prob_fit * 100)}%</span>
                      <span className="text-sky-300/90">L {Math.round(h.prob_large * 100)}%</span>
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={onLogout}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" /> Log Out
            </button>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
