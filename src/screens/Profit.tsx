import { useState } from 'react'
import { useStore, saleRevenue, saleProfit } from '../lib/store'
import type { Sale } from '../types'
import { fmtEur, fmtEurInt, fmtGrams, fmtMonthShort, startOfMonth, startOfWeek } from '../lib/format'
import { Card, Empty, Select, Stat } from '../components/ui'

type Period = 'week' | 'month'

const ALL = '__all__'

/** Profit per calendar month for the last `n` months, oldest first. */
function monthlyProfits(sales: Sale[], n: number) {
  const now = new Date()
  const months: { key: string; profit: number }[] = []
  for (let i = n - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const profit = sales
      .filter(s => {
        const t = new Date(s.date)
        return t >= start && t < end
      })
      .reduce((a, s) => a + saleProfit(s), 0)
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`
    months.push({ key, profit })
  }
  return months
}

function totals(sales: Sale[]) {
  const revenue = sales.reduce((a, s) => a + saleRevenue(s), 0)
  const profit = sales.reduce((a, s) => a + saleProfit(s), 0)
  const grams = sales.reduce((a, s) => a + s.grams, 0)
  return { revenue, profit, cogs: revenue - profit, grams, count: sales.length }
}

export default function Profit() {
  const { state } = useStore()
  const [period, setPeriod] = useState<Period>('week')
  const [productId, setProductId] = useState(ALL)

  // a product deleted or renamed away shouldn't leave the screen stuck on nothing
  const scope = state.products.some(p => p.id === productId) ? productId : ALL
  const scoped = scope === ALL ? state.sales : state.sales.filter(s => s.productId === scope)

  const from = period === 'week' ? startOfWeek() : startOfMonth()
  const inPeriod = (s: Sale) => new Date(s.date) >= from
  const sales = scoped.filter(inPeriod)

  const t = totals(sales)
  const unpaidRevenue = sales.filter(s => !s.paid).reduce((a, s) => a + saleRevenue(s), 0)

  // every product that moved this period, best earner first
  const breakdown = state.products
    .map(p => ({ ...p, ...totals(state.sales.filter(s => s.productId === p.id && inPeriod(s))) }))
    .filter(b => b.count > 0)
    .sort((a, b) => b.profit - a.profit)

  const months = monthlyProfits(scoped, 6)
  const maxAbs = Math.max(...months.map(m => Math.abs(m.profit)), 1)
  const diff = months[months.length - 1].profit - months[months.length - 2].profit

  const periodLabel = period === 'week' ? 'questa settimana' : 'questo mese'
  const scopeName = scope === ALL ? null : state.products.find(p => p.id === scope)?.name

  return (
    <div className="space-y-4">
      {state.products.length > 1 && (
        <Select value={scope} onChange={e => setProductId(e.target.value)}>
          <option value={ALL}>Tutti i prodotti</option>
          {state.products.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      )}

      <div className="grid grid-cols-2 gap-1 bg-panel border border-white/5 rounded-xl p-1">
        {(['week', 'month'] as const).map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              period === p ? 'bg-accent text-amber-950' : 'text-stone-400'
            }`}
          >
            {p === 'week' ? 'Questa settimana' : 'Questo mese'}
          </button>
        ))}
      </div>

      {sales.length === 0 ? (
        <Empty>
          Nessuna vendita {periodLabel}
          {scopeName ? ` di ${scopeName}` : ''}.
        </Empty>
      ) : (
        <>
          <Card className="bg-gradient-to-b from-panel2 to-panel">
            <div className="text-[11px] uppercase tracking-widest text-stone-500">
              Profitto{scopeName ? ` · ${scopeName}` : ''}
            </div>
            <div className="mt-1 text-4xl font-bold text-accent tabular-nums glow-gold">{fmtEur(t.profit)}</div>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Ricavi" value={fmtEur(t.revenue)} />
            <Stat label="Costo merce" value={fmtEur(t.cogs)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Grammi venduti" value={fmtGrams(t.grams)} />
            <Stat label="Vendite" value={String(t.count)} />
          </div>
          {unpaidRevenue > 0 && (
            <p className="text-sm text-stone-500 text-center px-4">
              {fmtEur(unpaidRevenue)} di questi ricavi non sono ancora incassati — vedi Debiti.
            </p>
          )}
        </>
      )}

      {scope === ALL && state.products.length > 1 && breakdown.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 pt-4 pb-2 text-[11px] uppercase tracking-widest text-stone-500">
            Per prodotto · {periodLabel}
          </div>
          <ul className="divide-y divide-white/5">
            {breakdown.map(b => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => setProductId(b.id)}
                  className="w-full text-left px-4 py-3 active:bg-panel2 transition"
                >
                  <div className="flex justify-between items-baseline gap-3">
                    <span className="font-semibold truncate">{b.name}</span>
                    <span
                      className={`tabular-nums font-semibold shrink-0 ${
                        b.profit < 0 ? 'text-danger' : 'text-accent'
                      }`}
                    >
                      {fmtEur(b.profit)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                    {fmtGrams(b.grams)} venduti · {fmtEur(b.profit / b.grams)} di profitto al grammo
                  </div>
                  <div className="text-xs text-stone-500 tabular-nums">
                    Ricavi {fmtEur(b.revenue)} · Costo merce {fmtEur(b.cogs)}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {scoped.length > 0 && (
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <div className="text-[11px] uppercase tracking-widest text-stone-500">
              Andamento mensile{scopeName ? ` · ${scopeName}` : ''}
            </div>
            {diff !== 0 && (
              <span className={`text-xs font-medium shrink-0 ${diff > 0 ? 'text-accent' : 'text-danger'}`}>
                {diff > 0 ? '▲' : '▼'} {fmtEurInt(Math.abs(diff))} vs {fmtMonthShort(months[months.length - 2].key)}
              </span>
            )}
          </div>

          <div className="mt-4 flex items-end gap-2 h-24">
            {months.map(m => (
              <div key={m.key} className="flex-1 h-full flex flex-col justify-end">
                <div
                  className={`rounded-t-md min-h-[3px] ${
                    m.profit < 0 ? 'bg-danger/80' : m.profit > 0 ? 'bg-accent/85' : 'bg-white/10'
                  }`}
                  style={{ height: `${Math.max((Math.abs(m.profit) / maxAbs) * 100, 3)}%` }}
                />
              </div>
            ))}
          </div>

          <div className="mt-2 flex gap-2 border-t border-white/5 pt-2">
            {months.map(m => (
              <div key={m.key} className="flex-1 text-center">
                <div className="text-[10px] uppercase text-stone-500">{fmtMonthShort(m.key)}</div>
                <div
                  className={`text-xs font-medium tabular-nums ${
                    m.profit < 0 ? 'text-danger' : m.profit > 0 ? '' : 'text-stone-600'
                  }`}
                >
                  {fmtEurInt(m.profit)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
