import { useEffect, useState } from 'react'
import { useStore, stockInfo, stockPeak } from '../lib/store'
import type { Purchase } from '../types'
import { fmtEur, fmtGrams, fmtDate, parseNum } from '../lib/format'
import { Button, Card, Input, Label, Select, TrashIcon } from '../components/ui'
import Warehouse from '../components/Warehouse'

const NEW_PRODUCT = '__new__'

export default function Stock() {
  const { state, dispatch } = useStore()
  const [productId, setProductId] = useState(state.products[0]?.id ?? NEW_PRODUCT)
  const [newProduct, setNewProduct] = useState('')
  const [grams, setGrams] = useState('')
  const [cost, setCost] = useState('')
  const [saved, setSaved] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [delMsg, setDelMsg] = useState('')

  // after creating a product via "+ nuovo", select it
  useEffect(() => {
    if (productId === NEW_PRODUCT && newProduct.trim()) {
      const created = state.products.find(p => p.name.toLowerCase() === newProduct.trim().toLowerCase())
      if (created) {
        setProductId(created.id)
        setNewProduct('')
      }
    }
  }, [state.products, productId, newProduct])

  const isNew = productId === NEW_PRODUCT
  const stock = isNew ? { grams: 0, avgCostPerGram: 0, value: 0 } : stockInfo(state, productId)
  const peak = isNew ? 0 : stockPeak(state, productId)

  const g = parseNum(grams)
  const c = parseNum(cost)
  const valid = g > 0 && c >= 0 && (!isNew || newProduct.trim().length > 0)

  function addPurchase() {
    if (!valid) return
    dispatch({
      type: 'addPurchase',
      grams: g,
      totalCost: c,
      productId: isNew ? '' : productId,
      productName: isNew ? newProduct : undefined,
    })
    setGrams('')
    setCost('')
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function removePurchase(p: Purchase) {
    // those grams may already be sold — removing the purchase would leave
    // negative stock, so refuse instead of silently corrupting the numbers
    if (p.grams > stock.grams + 0.0001) {
      setDelMsg('Non puoi eliminare questo acquisto: parte di quei grammi è già stata venduta.')
      return
    }
    if (!confirm(`Eliminare l'acquisto di ${fmtGrams(p.grams)} da ${fmtEur(p.totalCost)}?`)) return
    dispatch({ type: 'deletePurchase', purchaseId: p.id })
    setDelMsg('')
  }

  function startRename() {
    setRenameValue(state.products.find(p => p.id === productId)?.name ?? '')
    setRenaming(true)
  }

  function saveRename() {
    if (!renameValue.trim()) return
    dispatch({ type: 'renameProduct', productId, name: renameValue })
    setRenaming(false)
  }

  const recent = [...state.purchases]
    .reverse()
    .filter(p => !isNew && p.productId === productId)
    .slice(0, 5)

  return (
    <div className="space-y-4">
      {state.products.length > 0 &&
        (renaming ? (
          <div className="flex gap-2">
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
            <button
              onClick={saveRename}
              disabled={!renameValue.trim()}
              className="shrink-0 w-12 rounded-xl bg-accent text-amber-950 font-bold text-lg active:scale-95 transition disabled:opacity-40"
            >
              ✓
            </button>
            <button
              onClick={() => setRenaming(false)}
              className="shrink-0 w-12 rounded-xl bg-panel2 border border-white/10 text-stone-400 active:scale-95 transition"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Select value={productId} onChange={e => setProductId(e.target.value)}>
              {state.products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value={NEW_PRODUCT}>+ Nuovo prodotto…</option>
            </Select>
            {!isNew && (
              <button
                onClick={startRename}
                aria-label="Rinomina prodotto"
                className="shrink-0 w-12 rounded-xl bg-panel2 border border-white/10 text-stone-400 active:scale-95 transition"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5 mx-auto"
                >
                  <path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
              </button>
            )}
          </div>
        ))}

      <Card className="bg-gradient-to-b from-panel2 to-panel">
        <div className="text-[11px] uppercase tracking-widest text-stone-500">
          {isNew ? 'Nuovo prodotto' : 'Disponibile'}
        </div>
        <div className="mt-1 text-4xl font-bold tabular-nums text-accent glow-gold">{fmtGrams(stock.grams)}</div>
        <div className="mt-4">
          <Warehouse fraction={peak > 0 ? stock.grams / peak : 0} />
        </div>
        <div className="mt-3 pt-3 border-t border-white/5 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-stone-500">Costo medio / g</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums">{fmtEur(stock.avgCostPerGram)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-stone-500">Valore scorta</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums">{fmtEur(stock.value)}</div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold mb-3">Aggiungi acquisto</h2>
        {isNew && (
          <div className="mb-3">
            <Label>Nome prodotto</Label>
            <Input
              placeholder="Es. Amnesia, Lemon Haze…"
              value={newProduct}
              onChange={e => setNewProduct(e.target.value)}
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Grammi</Label>
            <Input inputMode="decimal" placeholder="0" value={grams} onChange={e => setGrams(e.target.value)} />
          </div>
          <div>
            <Label>Totale pagato (€)</Label>
            <Input inputMode="decimal" placeholder="0" value={cost} onChange={e => setCost(e.target.value)} />
          </div>
        </div>
        {g > 0 && c >= 0 && <p className="text-sm text-stone-400 mt-2">= {fmtEur(c / g)} al grammo</p>}
        <Button className="w-full mt-3" disabled={!valid} onClick={addPurchase}>
          {saved ? 'Aggiunto ✓' : 'Aggiungi alla scorta'}
        </Button>
      </Card>

      {recent.length > 0 && (
        <Card>
          <h2 className="font-semibold mb-2">Acquisti recenti</h2>
          <ul className="divide-y divide-white/5">
            {recent.map(p => (
              <li key={p.id} className="py-2.5 flex items-center gap-3 text-sm">
                <span className="text-stone-500 w-10 shrink-0 tabular-nums">{fmtDate(p.date)}</span>
                <span className="flex-1">{fmtGrams(p.grams)}</span>
                <span className="tabular-nums">{fmtEur(p.totalCost)}</span>
                <button
                  type="button"
                  onClick={() => removePurchase(p)}
                  aria-label={`Elimina acquisto del ${fmtDate(p.date)}`}
                  className="shrink-0 text-stone-600 p-1 -m-1 active:scale-90 transition"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
          {delMsg && <p className="text-sm text-danger mt-2">{delMsg}</p>}
        </Card>
      )}
    </div>
  )
}
