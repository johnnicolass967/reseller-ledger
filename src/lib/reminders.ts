import type { State } from './store'
import { daysSince, fmtEur } from './format'

export const DEFAULT_DUE_DAYS = 7

const NOTIFY_KEY = 'reseller-ledger:notify:v1'

interface NotifyState {
  enabled: boolean
  /** clientId → last day (yyyy-mm-dd) we notified, so each debt pings max once per day */
  last: Record<string, string>
}

export function loadNotify(): NotifyState {
  try {
    const d = JSON.parse(localStorage.getItem(NOTIFY_KEY) ?? '') as Partial<NotifyState>
    if (d && typeof d === 'object') return { enabled: !!d.enabled, last: d.last ?? {} }
  } catch {
    // missing or corrupt → defaults
  }
  return { enabled: false, last: {} }
}

function saveNotify(ns: NotifyState) {
  localStorage.setItem(NOTIFY_KEY, JSON.stringify(ns))
}

export interface OverdueGroup {
  clientId: string
  name: string
  total: number
  oldestDays: number
  dueDays: number
}

export function overdueByClient(state: State): OverdueGroup[] {
  const out: OverdueGroup[] = []
  for (const c of state.clients) {
    const dueDays = c.dueDays ?? DEFAULT_DUE_DAYS
    const overdue = state.sales.filter(s => !s.paid && s.clientId === c.id && daysSince(s.date) > dueDays)
    if (overdue.length === 0) continue
    out.push({
      clientId: c.id,
      name: c.name,
      total: overdue.reduce((a, s) => a + s.grams * s.pricePerGram, 0),
      oldestDays: Math.max(...overdue.map(s => daysSince(s.date))),
      dueDays,
    })
  }
  return out
}

async function show(title: string, body: string) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(title, { body, icon: `${import.meta.env.BASE_URL}icon-192.png`, badge: `${import.meta.env.BASE_URL}icon-192.png` })
      return
    }
  } catch {
    // fall through to plain Notification
  }
  try {
    new Notification(title, { body, icon: `${import.meta.env.BASE_URL}icon-192.png` })
  } catch {
    // notifications unavailable — silently skip
  }
}

/** Fire a notification for every overdue client, at most once per client per day. */
export async function checkAndNotify(state: State) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const ns = loadNotify()
  if (!ns.enabled) return
  const today = new Date().toISOString().slice(0, 10)
  let changed = false
  for (const g of overdueByClient(state)) {
    if (ns.last[g.clientId] === today) continue
    await show(
      `${g.name} ha ${fmtEur(g.total)} di debito vecchio`,
      g.oldestDays === g.dueDays + 1 && g.dueDays === 7
        ? 'È già passata una settimana — ora di farsi pagare!'
        : `Sono passati ${g.oldestDays} giorni — ora di farsi pagare!`,
    )
    ns.last[g.clientId] = today
    changed = true
  }
  if (changed) saveNotify(ns)
}

/** Ask permission and turn reminders on. Returns false if the browser refused. */
export async function enableReminders(state: State): Promise<boolean> {
  if (!('Notification' in window)) return false
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return false
  const ns = loadNotify()
  ns.enabled = true
  saveNotify(ns)
  await checkAndNotify(state)
  return true
}

export function remindersActive(): boolean {
  return 'Notification' in window && Notification.permission === 'granted' && loadNotify().enabled
}
