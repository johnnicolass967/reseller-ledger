import { useState } from 'react'
import { useStore, saleRevenue, saleProfit, type State } from '../lib/store'
import { fmtEur, fmtEurInt, fmtGrams, fmtMonthShort, startOfMonth, startOfWeek } from '../lib/format'
import { Card, Empty, Stat } from '../components/ui'

type Period = 'week' | 'month'

/** Profit per calendar month for the last `n` months, oldest first. */
function monthlyProfits(state: State, n: number) {
  const now = new Date()
  const months: { key: string; profit: number }[] = []
  for (let i = n - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const profit = state.sales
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

export default function Profit() {
  const { state } = useStore()
  const [period, setPeriod] = useState<Period>('week')

  const from = period === 'week' ? startOfWeek() : startOfMonth()
  const sales = state.sales.filter(s => new Date(s.date) >= from)

  const revenue = sales.reduce((a, s) => a + saleRevenue(s), 0)
  const profit = sales.reduce((a, s) => a + saleProfit(s), 0)
  const cogs = revenue - profit
  const grams = sales.reduce((a, s) => a + s.grams, 0)
  const unpaidRevenue = sales.filter(s => !s.paid).reduce((a, s) => a + saleRevenue(s), 0)

  const months = monthlyProfits(state, 6)
  const maxAbs = Math.max(...months.map(m => Math.abs(m.profit)), 1)
  const cur = months[months.length - 1].profit
  const prev = months[months.length - 2].profit
  const diff = cur - prev

  return (
    <div className="space-y-4">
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
        <Empty>Nessuna vendita {period === 'week' ? 'questa settimana' : 'questo mese'}.</Empty>
      ) : (
        <>
          <Card className="bg-gradient-to-b from-panel2 to-panel">
            <div className="text-[11px] uppercase tracking-widest text-stone-500">Profitto</div>
            <div className="mt-1 text-4xl font-bold text-accent tabular-nums glow-gold">{fmtEur(profit)}</div>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Ricavi" value={fmtEur(revenue)} />
            <Stat label="Costo merce" value={fmtEur(cogs)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Grammi venduti" value={fmtGrams(grams)} />
            <Stat label="Vendite" value={String(sales.length)} />
          </div>
          {unpaidRevenue > 0 && (
            <p className="text-sm text-stone-500 text-center px-4">
              {fmtEur(unpaidRevenue)} di questi ricavi non sono ancora incassati — vedi Debiti.
            </p>
          )}
        </>
      )}

      {state.sales.length > 0 && (
        <Card>
          <div className="flex items-baseline justify-between">
            <div className="text-[11px] uppercase tracking-widest text-stone-500">Andamento mensile</div>
            {diff !== 0 && (
              <span className={`text-xs font-medium ${diff > 0 ? 'text-accent' : 'text-danger'}`}>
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
