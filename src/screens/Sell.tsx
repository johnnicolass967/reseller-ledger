import { useState } from 'react'
import { useStore, stockInfo, clientName, productName, saleRevenue } from '../lib/store'
import type { Sale } from '../types'
import { fmtDate, fmtEur, fmtGrams, fmtMonth, parseNum } from '../lib/format'
import { Button, Card, Empty, Input, Label, Select } from '../components/ui'

const NEW_CLIENT = '__new__'

export default function Sell() {
  const { state, dispatch } = useStore()

  const [productId, setProductId] = useState(state.products[0]?.id ?? '')
  const [grams, setGrams] = useState('')
  const [price, setPrice] = useState('')
  const [clientId, setClientId] = useState(state.clients.length ? state.clients[0].id : NEW_CLIENT)
  const [newName, setNewName] = useState('')
  const [paid, setPaid] = useState(true)
  const [saved, setSaved] = useState(false)

  if (state.products.length === 0) {
    return <Empty>Prima aggiungi un acquisto nella Scorta.</Empty>
  }

  const stock = productId ? stockInfo(state, productId) : { grams: 0, avgCostPerGram: 0, value: 0 }

  const g = parseNum(grams)
  const p = parseNum(price)
  const tooMuch = g > stock.grams + 0.0001
  const hasBuyer = clientId !== NEW_CLIENT || newName.trim().length > 0
  const valid = g > 0 && p >= 0 && hasBuyer && !tooMuch && !!productId

  const revenue = g > 0 && p >= 0 ? g * p : 0
  const profit = g > 0 && p >= 0 ? g * (p - stock.avgCostPerGram) : 0

  function sell() {
    if (!valid) return
    dispatch({
      type: 'addSale',
      grams: g,
      pricePerGram: p,
      clientId: clientId === NEW_CLIENT ? '' : clientId,
      clientName: clientId === NEW_CLIENT ? newName : undefined,
      paid,
      productId,
    })
    setGrams('')
    setNewName('')
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-4">
      {state.products.length > 1 && (
        <Select value={productId} onChange={e => setProductId(e.target.value)}>
          {state.products.map(pr => (
            <option key={pr.id} value={pr.id}>
              {pr.name}
            </option>
          ))}
        </Select>
      )}

      <Card className="flex justify-between items-center py-3.5">
        <span className="text-sm text-stone-400">
          In magazzino · <span className="text-stone-300">{productName(state, productId)}</span>
        </span>
        <span className="font-semibold text-accent tabular-nums">{fmtGrams(stock.grams)}</span>
      </Card>

      <Card>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Grammi</Label>
            <Input inputMode="decimal" placeholder="0" value={grams} onChange={e => setGrams(e.target.value)} />
          </div>
          <div>
            <Label>Prezzo / g (€)</Label>
            <Input inputMode="decimal" placeholder="0" value={price} onChange={e => setPrice(e.target.value)} />
          </div>
        </div>
        {tooMuch && (
          <p className="text-sm text-danger mt-2">
            Solo {fmtGrams(stock.grams)} di {productName(state, productId)} disponibili.
          </p>
        )}

        <div className="mt-3">
          <Label>Acquirente</Label>
          <Select value={clientId} onChange={e => setClientId(e.target.value)}>
            {state.clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NEW_CLIENT}>+ Nuovo acquirente…</option>
          </Select>
          {clientId === NEW_CLIENT && (
            <Input
              className="mt-2"
              placeholder="Nome acquirente"
              value={newName}
              onChange={e => setNewName(e.target.value)}
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => setPaid(!paid)}
          className={`mt-4 w-full rounded-xl px-4 py-3 border text-base font-medium transition ${
            paid ? 'border-accent/60 text-accent bg-accent/10' : 'border-danger/60 text-danger bg-danger/10'
          }`}
        >
          {paid ? 'Pagato subito ✓' : 'Non pagato — va nei Debiti'}
        </button>
      </Card>

      <Card className="space-y-1.5">
        <Row label="Totale" value={fmtEur(revenue)} />
        <Row label={`Costo (${fmtEur(stock.avgCostPerGram)}/g)`} value={fmtEur(revenue - profit)} />
        <div className="border-t border-white/5 pt-1.5">
          <Row label="Profitto" value={fmtEur(profit)} accent={profit >= 0} danger={profit < 0} big />
        </div>
      </Card>

      <Button className="w-full" disabled={!valid} onClick={sell}>
        {saved ? 'Vendita registrata ✓' : 'Registra vendita'}
      </Button>

      <SalesLog />
    </div>
  )
}

function SalesLog() {
  const { state } = useStore()
  if (state.sales.length === 0) return null

  const showProduct = state.products.length > 1

  // newest sale first, grouped by calendar month
  const byMonth = new Map<string, Sale[]>()
  for (const s of [...state.sales].reverse()) {
    const key = s.date.slice(0, 7)
    byMonth.set(key, [...(byMonth.get(key) ?? []), s])
  }
  const currentKey = new Date().toISOString().slice(0, 7)

  return (
    <div className="space-y-3 pt-2">
      <h2 className="text-[11px] uppercase tracking-widest text-stone-500 px-1">Registro vendite</h2>
      {[...byMonth.entries()].map(([key, sales]) => {
        const total = sales.reduce((a, s) => a + saleRevenue(s), 0)
        return (
          <Card key={key} className="p-0 overflow-hidden">
            <details open={key === currentKey}>
              <summary className="flex justify-between items-center px-4 py-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                <span className="font-semibold">{fmtMonth(key)}</span>
                <span className="text-sm text-stone-400 tabular-nums">
                  {sales.length} {sales.length === 1 ? 'vendita' : 'vendite'} · {fmtEur(total)}
                </span>
              </summary>
              <ul className="divide-y divide-white/5 border-t border-white/5 px-4">
                {sales.map(s => (
                  <li key={s.id} className="py-2.5 flex items-center gap-3 text-sm">
                    <span className="text-stone-500 w-10 shrink-0">{fmtDate(s.date)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="truncate">{clientName(state, s.clientId)}</div>
                      {showProduct && (
                        <div className="text-xs text-stone-500 truncate">{productName(state, s.productId)}</div>
                      )}
                    </div>
                    <span className="text-stone-400">{fmtGrams(s.grams)}</span>
                    <span className="tabular-nums w-16 text-right">{fmtEur(saleRevenue(s))}</span>
                    <span
                      className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                        s.paid ? 'bg-accent/15 text-accent' : 'bg-danger/15 text-danger'
                      }`}
                    >
                      {s.paid ? 'pagato' : 'debito'}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </Card>
        )
      })}
    </div>
  )
}

function Row({
  label,
  value,
  accent = false,
  danger = false,
  big = false,
}: {
  label: string
  value: string
  accent?: boolean
  danger?: boolean
  big?: boolean
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-stone-400">{label}</span>
      <span
        className={`tabular-nums ${big ? 'text-xl font-semibold' : ''} ${accent ? 'text-accent' : ''} ${
          danger ? 'text-danger' : ''
        }`}
      >
        {value}
      </span>
    </div>
  )
}
