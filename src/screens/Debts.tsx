import { useState } from 'react'
import { useStore, clientName, saleRevenue } from '../lib/store'
import type { Sale } from '../types'
import { fmtEur, fmtGrams, fmtDate, daysSince } from '../lib/format'
import { DEFAULT_DUE_DAYS, enableReminders, remindersActive } from '../lib/reminders'
import { Button, Card, Empty } from '../components/ui'

function ageLabel(days: number): string {
  if (days === 0) return 'oggi'
  if (days === 1) return 'ieri'
  return `${days} giorni fa`
}

export default function Debts() {
  const { state, dispatch } = useStore()
  const [, rerender] = useState(0)
  const [denied, setDenied] = useState(false)
  const unpaid = state.sales.filter(s => !s.paid)

  const supported = 'Notification' in window
  const active = supported && remindersActive()

  async function enable() {
    const ok = await enableReminders(state)
    setDenied(!ok)
    rerender(x => x + 1)
  }

  const byClient = new Map<string, Sale[]>()
  for (const s of unpaid) {
    byClient.set(s.clientId, [...(byClient.get(s.clientId) ?? []), s])
  }
  // oldest debt first
  const groups = [...byClient.entries()].sort(
    (a, b) => Math.min(...a[1].map(s => +new Date(s.date))) - Math.min(...b[1].map(s => +new Date(s.date))),
  )
  const totalOwed = unpaid.reduce((a, s) => a + saleRevenue(s), 0)

  return (
    <div className="space-y-4">
      {supported &&
        (active ? (
          <p className="text-xs text-stone-500 text-center">
            🔔 Promemoria attivi — controllo ogni volta che apri l'app
          </p>
        ) : (
          <Card>
            <h2 className="font-semibold">Promemoria debiti</h2>
            <p className="text-sm text-stone-400 mt-1.5">
              Ricevi una notifica quando qualcuno supera la scadenza ({DEFAULT_DUE_DAYS} giorni di default — regolabile
              per persona qui sotto).
            </p>
            {denied ? (
              <p className="text-sm text-danger mt-2">
                Notifiche bloccate — sbloccale nelle impostazioni del browser e riprova.
              </p>
            ) : (
              <Button className="w-full mt-3" onClick={() => void enable()}>
                Attiva promemoria
              </Button>
            )}
          </Card>
        ))}

      {unpaid.length === 0 ? (
        <Empty>Nessun debito. Hanno pagato tutti 🎉</Empty>
      ) : (
        <>
          <Card className="bg-gradient-to-b from-panel2 to-panel">
            <div className="text-[11px] uppercase tracking-widest text-stone-500">Ti devono in totale</div>
            <div className="mt-1 text-3xl font-bold text-danger tabular-nums glow-red">{fmtEur(totalOwed)}</div>
          </Card>

          {groups.map(([cid, sales]) => {
            const owed = sales.reduce((a, s) => a + saleRevenue(s), 0)
            const due = state.clients.find(c => c.id === cid)?.dueDays ?? DEFAULT_DUE_DAYS
            return (
              <Card key={cid}>
                <div className="flex justify-between items-center mb-2">
                  <h2 className="font-semibold">{clientName(state, cid)}</h2>
                  <span className="font-semibold tabular-nums">{fmtEur(owed)}</span>
                </div>
                <ul className="divide-y divide-white/5">
                  {sales.map(s => {
                    const days = daysSince(s.date)
                    const late = days > due
                    return (
                      <li key={s.id} className="py-2.5 flex items-center gap-3">
                        <div className="flex-1">
                          <div className="text-sm">
                            {fmtGrams(s.grams)} · {fmtEur(saleRevenue(s))}
                          </div>
                          <div className={`text-xs mt-0.5 ${late ? 'text-danger font-medium' : 'text-stone-500'}`}>
                            {fmtDate(s.date)} · {ageLabel(days)}
                            {late && ` · ⚠ oltre ${due} giorni`}
                          </div>
                        </div>
                        <button
                          onClick={() => dispatch({ type: 'markPaid', saleId: s.id })}
                          className="shrink-0 rounded-lg border border-accent/60 text-accent text-sm px-3 py-2 active:scale-95 transition"
                        >
                          Pagato
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <div className="mt-1 pt-2.5 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-stone-500">Scadenza per {clientName(state, cid)}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => dispatch({ type: 'adjustClientDueDays', clientId: cid, delta: -1 })}
                      className="w-8 h-8 rounded-lg bg-panel2 border border-white/10 text-lg leading-none active:scale-95 transition"
                    >
                      −
                    </button>
                    <span className="text-sm tabular-nums w-16 text-center">{due} giorni</span>
                    <button
                      onClick={() => dispatch({ type: 'adjustClientDueDays', clientId: cid, delta: 1 })}
                      className="w-8 h-8 rounded-lg bg-panel2 border border-white/10 text-lg leading-none active:scale-95 transition"
                    >
                      +
                    </button>
                  </div>
                </div>
              </Card>
            )
          })}
        </>
      )}
    </div>
  )
}
