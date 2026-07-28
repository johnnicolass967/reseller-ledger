import { useEffect, useState } from 'react'
import { useStore } from './lib/store'
import { checkAndNotify } from './lib/reminders'
import Stock from './screens/Stock'
import Sell from './screens/Sell'
import Debts from './screens/Debts'
import Profit from './screens/Profit'
import Backup from './screens/Backup'

type TabId = 'stock' | 'sell' | 'debts' | 'profit' | 'backup'

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'stock', label: 'Scorta', icon: 'M21 8l-9-5-9 5m18 0l-9 5m9-5v8l-9 5m0-8L3 8m9 5v8m-9-13v8l9 5' },
  { id: 'sell', label: 'Vendi', icon: 'M7 7h.01M3 5v6l10 10 8-8L11 3H5a2 2 0 00-2 2z' },
  { id: 'debts', label: 'Debiti', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  { id: 'profit', label: 'Profitti', icon: 'M4 20h16M6 16v-4m6 4V8m6 8V4' },
  { id: 'backup', label: 'Backup', icon: 'M12 3v12m0 0l-4-4m4 4l4-4M4 21h16' },
]

const TITLES: Record<TabId, string> = {
  stock: 'Scorta',
  sell: 'Nuova Vendita',
  debts: 'Debiti',
  profit: 'Profitti',
  backup: 'Backup',
}

export default function App() {
  const [tab, setTab] = useState<TabId>('stock')
  const { state, saveFailed } = useStore()
  const unpaidCount = state.sales.filter(s => !s.paid).length

  // overdue-debt reminders: check on open and whenever the app comes back to the foreground
  useEffect(() => {
    void checkAndNotify(state)
    const onVisible = () => {
      if (!document.hidden) void checkAndNotify(state)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [state])

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-4">
        <div className="flex items-center justify-center gap-3 text-[11px] font-display font-bold uppercase tracking-[0.35em] text-accent/80">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-accent/50" />
          Reseller Ledger
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-accent/50" />
        </div>
        <h1 className="font-display text-[26px] font-bold tracking-wide text-center mt-1.5 glow-gold">
          {TITLES[tab]}
        </h1>
        <div className="mt-3 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      </header>

      {saveFailed && (
        <div className="mx-4 mb-3 rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger">
          ⚠ I dati non si stanno salvando su questo telefono. Esci dalla navigazione privata, oppure esporta un backup
          prima di chiudere.
        </div>
      )}

      <main className="flex-1 px-4 pb-32">
        <div key={tab} className="animate-fadeup">
          {tab === 'stock' && <Stock />}
          {tab === 'sell' && <Sell />}
          {tab === 'debts' && <Debts />}
          {tab === 'profit' && <Profit />}
          {tab === 'backup' && <Backup />}
        </div>
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-panel/90 backdrop-blur-md border-t border-accent/15">
        <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {TABS.map(t => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative flex flex-col items-center gap-1 pt-2 pb-2.5 text-[11px] font-medium transition ${
                  active ? 'text-accent' : 'text-stone-500'
                }`}
              >
                <span
                  key={active ? 'on' : 'off'}
                  className={`px-3 py-0.5 rounded-full transition ${
                    active ? 'bg-accent/15 animate-pop drop-shadow-[0_0_10px_rgba(216,168,64,0.55)]' : ''
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-6 h-6"
                  >
                    <path d={t.icon} />
                  </svg>
                </span>
                {t.label}
                {t.id === 'debts' && unpaidCount > 0 && (
                  <span className="absolute top-0.5 right-[calc(50%-1.6rem)] bg-danger text-white text-[10px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
                    {unpaidCount}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
