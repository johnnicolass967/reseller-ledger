import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-panel border border-white/5 rounded-2xl p-4 shadow-lg shadow-black/25 ${className}`}>
      {children}
    </div>
  )
}

export function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card>
      <div className="text-[11px] uppercase tracking-widest text-stone-500">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tabular-nums ${accent ? 'text-accent' : ''}`}>{value}</div>
    </Card>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <label className="block text-sm text-stone-400 mb-1.5">{children}</label>
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props
  return (
    <input
      {...rest}
      className={`w-full bg-panel2 border border-white/10 rounded-xl px-3.5 py-3 text-base outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20 placeholder:text-stone-600 ${className}`}
    />
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = '', ...rest } = props
  return (
    <select
      {...rest}
      className={`w-full bg-panel2 border border-white/10 rounded-xl px-3.5 py-3 text-base outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20 appearance-none ${className}`}
    />
  )
}

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' }) {
  const { className = '', variant = 'primary', ...rest } = props
  const style =
    variant === 'primary'
      ? 'bg-accent text-amber-950 font-semibold shadow-lg shadow-accent/20 disabled:opacity-40 disabled:shadow-none'
      : 'bg-panel2 border border-white/10 text-stone-200'
  return (
    <button {...rest} className={`rounded-xl px-4 py-3.5 text-base active:scale-[0.98] transition ${style} ${className}`} />
  )
}

export function TrashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />
    </svg>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center text-stone-500 py-12 text-sm">{children}</div>
}
