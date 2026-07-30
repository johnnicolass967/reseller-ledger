export function fmtEur(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })
}

export function fmtGrams(n: number): string {
  return `${n.toLocaleString('it-IT', { maximumFractionDigits: 2 })} g`
}

export function fmtEurInt(n: number): string {
  return `${Math.round(n).toLocaleString('it-IT')} €`
}

/** "2026-07" → "Luglio 2026" */
export function fmtMonth(key: string): string {
  const label = new Date(`${key}-01T00:00:00`).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Short month name, e.g. "lug" */
export function fmtMonthShort(key: string): string {
  return new Date(`${key}-01T00:00:00`).toLocaleDateString('it-IT', { month: 'short' })
}

export function fmtDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })
}

/** "30 luglio 2026, 14:05" — for the sale detail panel. */
export function fmtDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toLocaleTimeString(
    'it-IT',
    { hour: '2-digit', minute: '2-digit' },
  )}`
}

/** Parse user input accepting both comma and dot as decimal separator. */
export function parseNum(s: string): number {
  const n = parseFloat(s.trim().replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
}

/** Monday 00:00 of the current week. */
export function startOfWeek(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export function startOfMonth(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d
}
