import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore, saleRevenue } from '../lib/store'
import { fmtEur, fmtGrams } from '../lib/format'
import { Input, TrashIcon } from './ui'

export const NEW_PRODUCT = '__new__'

const LONG_PRESS_MS = 500
const MOVE_TOLERANCE = 10 // px of drift before we call it a scroll, not a hold

export default function ProductPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')

  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const origin = useRef<{ x: number; y: number } | null>(null)

  const selected = state.products.find(p => p.id === value)
  const target = state.products.find(p => p.id === actionId)

  function closeAll() {
    setOpen(false)
    setActionId(null)
    setConfirming(false)
    setRenaming(false)
  }

  function openActions(id: string) {
    setActionId(id)
    setConfirming(false)
    setRenaming(false)
    setRenameValue(state.products.find(p => p.id === id)?.name ?? '')
  }

  function cancelTimer() {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }

  function pressStart(e: ReactPointerEvent, id: string) {
    fired.current = false
    origin.current = { x: e.clientX, y: e.clientY }
    cancelTimer()
    timer.current = window.setTimeout(() => {
      fired.current = true
      timer.current = null
      navigator.vibrate?.(15)
      openActions(id)
    }, LONG_PRESS_MS)
  }

  function pressMove(e: ReactPointerEvent) {
    if (!origin.current || timer.current === null) return
    const dx = e.clientX - origin.current.x
    const dy = e.clientY - origin.current.y
    if (dx * dx + dy * dy > MOVE_TOLERANCE * MOVE_TOLERANCE) cancelTimer()
  }

  function pressEnd(id: string) {
    cancelTimer()
    if (fired.current) return // the hold already opened the menu
    onChange(id)
    setOpen(false)
  }

  function saveRename() {
    if (!renameValue.trim() || !actionId) return
    dispatch({ type: 'renameProduct', productId: actionId, name: renameValue })
    setRenaming(false)
    setActionId(null)
  }

  function confirmDelete() {
    if (!actionId) return
    const next = state.products.find(p => p.id !== actionId)
    dispatch({ type: 'deleteProduct', productId: actionId })
    if (value === actionId) onChange(next?.id ?? NEW_PRODUCT)
    closeAll()
  }

  // exactly what disappears with this product, spelled out before the tap
  const doomed = actionId
    ? {
        purchases: state.purchases.filter(p => p.productId === actionId),
        sales: state.sales.filter(s => s.productId === actionId),
      }
    : null
  const doomedDebt = doomed?.sales.filter(s => !s.paid).reduce((a, s) => a + saleRevenue(s), 0) ?? 0
  const doomedGrams = doomed
    ? doomed.purchases.reduce((a, p) => a + p.grams, 0) - doomed.sales.reduce((a, s) => a + s.grams, 0)
    : 0

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between gap-3 bg-panel2 border border-white/10 rounded-xl px-3.5 py-3 text-base text-left transition active:scale-[0.99]"
      >
        <span className="truncate">{value === NEW_PRODUCT || !selected ? 'Nuovo prodotto…' : selected.name}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="w-4 h-4 shrink-0 text-stone-500"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Chiudi"
            onClick={closeAll}
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />

          <div className="relative bg-panel border-t border-white/10 rounded-t-2xl pb-[env(safe-area-inset-bottom)] animate-fadeup max-h-[80dvh] overflow-y-auto">
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15" />

            {/* stage 3 — the point of no return */}
            {target && confirming ? (
              <div className="p-4">
                <h2 className="font-display text-xl text-danger">Eliminare «{target.name}»?</h2>
                <p className="text-sm text-stone-400 mt-2">Spariscono per sempre, senza modo di recuperarli:</p>
                <ul className="mt-3 space-y-1 text-sm">
                  <li className="flex justify-between">
                    <span className="text-stone-400">Acquisti</span>
                    <span className="tabular-nums">{doomed?.purchases.length}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-stone-400">Vendite</span>
                    <span className="tabular-nums">{doomed?.sales.length}</span>
                  </li>
                  {doomedGrams > 0.0001 && (
                    <li className="flex justify-between">
                      <span className="text-stone-400">Scorta in magazzino</span>
                      <span className="tabular-nums">{fmtGrams(doomedGrams)}</span>
                    </li>
                  )}
                  {doomedDebt > 0 && (
                    <li className="flex justify-between">
                      <span className="text-stone-400">Debiti collegati</span>
                      <span className="tabular-nums text-danger">{fmtEur(doomedDebt)}</span>
                    </li>
                  )}
                </ul>
                {doomedDebt > 0 && (
                  <p className="text-sm text-danger mt-3">
                    Chi ti deve questi soldi sparisce dai Debiti. Fatti pagare prima.
                  </p>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="rounded-xl bg-panel2 border border-white/10 text-stone-200 py-3.5 text-base active:scale-[0.98] transition"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={confirmDelete}
                    className="rounded-xl bg-danger text-white font-semibold py-3.5 text-base active:scale-[0.98] transition"
                  >
                    Elimina
                  </button>
                </div>
              </div>
            ) : target ? (
              /* stage 2 — what do you want to do with this product */
              <div className="p-4">
                {renaming ? (
                  <>
                    <h2 className="font-semibold mb-3">Rinomina prodotto</h2>
                    <Input
                      autoFocus
                      placeholder="Nome prodotto"
                      value={renameValue}
                      onChange={e => setRenameValue(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') saveRename()
                        if (e.key === 'Escape') setRenaming(false)
                      }}
                    />
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRenaming(false)}
                        className="rounded-xl bg-panel2 border border-white/10 text-stone-200 py-3.5 text-base active:scale-[0.98] transition"
                      >
                        Annulla
                      </button>
                      <button
                        type="button"
                        onClick={saveRename}
                        disabled={!renameValue.trim()}
                        className="rounded-xl bg-accent text-amber-950 font-semibold py-3.5 text-base active:scale-[0.98] transition disabled:opacity-40"
                      >
                        Salva
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-xl truncate">{target.name}</h2>
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setRenaming(true)}
                        className="w-full flex items-center gap-3 rounded-xl bg-panel2 border border-white/10 px-4 py-3.5 text-base active:scale-[0.98] transition"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="w-4 h-4 text-stone-400"
                        >
                          <path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                        </svg>
                        Rinomina
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(true)}
                        className="w-full flex items-center gap-3 rounded-xl border border-danger/40 text-danger px-4 py-3.5 text-base active:scale-[0.98] transition"
                      >
                        <TrashIcon />
                        Elimina prodotto
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionId(null)}
                        className="w-full rounded-xl text-stone-400 px-4 py-3 text-sm"
                      >
                        Annulla
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* stage 1 — the list */
              <div className="p-2 pb-3">
                <h2 className="px-2 pt-2 pb-1 text-[11px] uppercase tracking-widest text-stone-500">Prodotti</h2>
                <ul>
                  {state.products.map(p => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onPointerDown={e => pressStart(e, p.id)}
                        onPointerMove={pressMove}
                        onPointerUp={() => pressEnd(p.id)}
                        onPointerLeave={cancelTimer}
                        onPointerCancel={cancelTimer}
                        onContextMenu={e => {
                          e.preventDefault()
                          openActions(p.id)
                        }}
                        className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-3.5 text-base text-left select-none touch-manipulation transition active:bg-panel2 ${
                          p.id === value ? 'text-accent' : ''
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        {p.id === value && <span aria-hidden="true">✓</span>}
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    onChange(NEW_PRODUCT)
                    setOpen(false)
                  }}
                  className="w-full text-left rounded-xl px-3.5 py-3.5 text-base text-stone-300 active:bg-panel2 transition"
                >
                  + Nuovo prodotto…
                </button>

                <p className="px-3.5 pt-2 pb-1 text-xs text-stone-500">
                  Tieni premuto un prodotto per rinominarlo o eliminarlo.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
