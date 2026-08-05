import { createContext, useContext, useEffect, useReducer, useState, type ReactNode, type Dispatch } from 'react'
import type { Client, Product, Purchase, Sale } from '../types'

export interface State {
  products: Product[]
  purchases: Purchase[]
  clients: Client[]
  sales: Sale[]
}

export type Action =
  | { type: 'addPurchase'; grams: number; totalCost: number; productId: string; productName?: string }
  | {
      type: 'addSale'
      grams: number
      pricePerGram: number
      clientId: string
      clientName?: string
      paid: boolean
      productId: string
    }
  | { type: 'markPaid'; saleId: string }
  | { type: 'deleteSale'; saleId: string }
  | { type: 'deletePurchase'; purchaseId: string }
  | { type: 'renameProduct'; productId: string; name: string }
  | { type: 'deleteProduct'; productId: string }
  | { type: 'adjustClientDueDays'; clientId: string; delta: number }
  | { type: 'import'; state: State }

const STORAGE_KEY = 'reseller-ledger:v1'
const EMPTY: State = { products: [], purchases: [], clients: [], sales: [] }

/**
 * Per-product stock, fully derived: grams left = Σ bought − Σ sold; cost of
 * remaining stock = Σ purchase costs − Σ (sale grams × snapshotted cost/g).
 * Each product carries its own running weighted average.
 */
export function stockInfo(state: State, productId: string) {
  const purchases = state.purchases.filter(p => p.productId === productId)
  const sales = state.sales.filter(s => s.productId === productId)
  const boughtGrams = purchases.reduce((a, p) => a + p.grams, 0)
  const boughtCost = purchases.reduce((a, p) => a + p.totalCost, 0)
  const soldGrams = sales.reduce((a, s) => a + s.grams, 0)
  const soldCost = sales.reduce((a, s) => a + s.grams * s.costPerGramAtSale, 0)
  const grams = boughtGrams - soldGrams
  const cost = boughtCost - soldCost
  const hasStock = grams > 0.0001
  const avgCostPerGram = hasStock ? cost / grams : 0
  // empty shelf is worth nothing: deleting rows can leave a few cents of
  // rounding residue in `cost`, and showing it next to 0 g reads as a bug
  return { grams, avgCostPerGram, value: hasStock ? Math.max(cost, 0) : 0 }
}

/** Highest stock level this product ever reached — the warehouse's "full" reference. */
export function stockPeak(state: State, productId: string): number {
  const events = [
    ...state.purchases.filter(p => p.productId === productId).map(p => ({ t: +new Date(p.date), d: p.grams })),
    ...state.sales.filter(s => s.productId === productId).map(s => ({ t: +new Date(s.date), d: -s.grams })),
  ].sort((a, b) => a.t - b.t)
  let run = 0
  let peak = 0
  for (const e of events) {
    run += e.d
    if (run > peak) peak = run
  }
  return peak
}

export function saleRevenue(s: Sale): number {
  return s.grams * s.pricePerGram
}

export function saleProfit(s: Sale): number {
  return s.grams * (s.pricePerGram - s.costPerGramAtSale)
}

export function clientName(state: State, clientId: string): string {
  return state.clients.find(c => c.id === clientId)?.name ?? 'Sconosciuto'
}

export function productName(state: State, productId: string): string {
  return state.products.find(p => p.id === productId)?.name ?? 'Prodotto'
}

/**
 * Accepts current-shape data AND pre-products data (no `products` array,
 * rows without productId): legacy rows get stamped onto a default product.
 * Returns null if the shape is unusable.
 */
export function migrate(d: unknown): State | null {
  if (typeof d !== 'object' || d === null) return null
  const s = d as Record<string, unknown>
  if (!Array.isArray(s.purchases) || !Array.isArray(s.clients) || !Array.isArray(s.sales)) return null
  const state: State = {
    products: Array.isArray(s.products) ? (s.products as Product[]) : [],
    purchases: s.purchases as Purchase[],
    clients: s.clients as Client[],
    sales: s.sales as Sale[],
  }
  const legacy = [...state.purchases, ...state.sales].filter(row => !row.productId)
  if (legacy.length > 0) {
    let def = state.products[0]
    if (!def) {
      def = { id: crypto.randomUUID(), name: 'Prodotto 1' }
      state.products = [def]
    }
    for (const row of legacy) row.productId = def.id
  }
  return state
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'addPurchase': {
      let products = state.products
      let productId = action.productId
      if (!productId && action.productName) {
        const name = action.productName.trim()
        const existing = products.find(p => p.name.toLowerCase() === name.toLowerCase())
        if (existing) {
          productId = existing.id
        } else {
          const np: Product = { id: crypto.randomUUID(), name }
          products = [...products, np]
          productId = np.id
        }
      }
      if (!productId) return state
      return {
        ...state,
        products,
        purchases: [
          ...state.purchases,
          {
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            grams: action.grams,
            totalCost: action.totalCost,
            productId,
          },
        ],
      }
    }
    case 'addSale': {
      let clients = state.clients
      let clientId = action.clientId
      if (!clientId && action.clientName) {
        const name = action.clientName.trim()
        const existing = clients.find(c => c.name.toLowerCase() === name.toLowerCase())
        if (existing) {
          clientId = existing.id
        } else {
          const c: Client = { id: crypto.randomUUID(), name }
          clients = [...clients, c]
          clientId = c.id
        }
      }
      const now = new Date().toISOString()
      const sale: Sale = {
        id: crypto.randomUUID(),
        date: now,
        grams: action.grams,
        pricePerGram: action.pricePerGram,
        clientId,
        paid: action.paid,
        costPerGramAtSale: stockInfo(state, action.productId).avgCostPerGram,
        productId: action.productId,
        ...(action.paid ? { paidDate: now } : {}),
      }
      return { ...state, clients, sales: [...state.sales, sale] }
    }
    case 'markPaid':
      return {
        ...state,
        sales: state.sales.map(s =>
          s.id === action.saleId ? { ...s, paid: true, paidDate: new Date().toISOString() } : s,
        ),
      }
    case 'deleteSale':
      // grams and their snapshotted cost flow back into stock automatically,
      // since stock is derived from the remaining rows
      return { ...state, sales: state.sales.filter(s => s.id !== action.saleId) }
    case 'deletePurchase': {
      const purchase = state.purchases.find(p => p.id === action.purchaseId)
      if (!purchase) return state
      const after = { ...state, purchases: state.purchases.filter(p => p.id !== action.purchaseId) }
      // refuse when those grams are already sold — stock would go negative
      if (stockInfo(after, purchase.productId).grams < -0.0001) return state
      return after
    }
    case 'renameProduct': {
      const name = action.name.trim()
      if (!name) return state
      return {
        ...state,
        products: state.products.map(p => (p.id === action.productId ? { ...p, name } : p)),
      }
    }
    case 'deleteProduct':
      // takes its whole history with it: purchases, sales, and therefore any
      // debts those sales carried. Clients survive — they buy other products.
      return {
        ...state,
        products: state.products.filter(p => p.id !== action.productId),
        purchases: state.purchases.filter(p => p.productId !== action.productId),
        sales: state.sales.filter(s => s.productId !== action.productId),
      }
    case 'adjustClientDueDays':
      return {
        ...state,
        clients: state.clients.map(c =>
          c.id === action.clientId
            ? { ...c, dueDays: Math.min(60, Math.max(1, (c.dueDays ?? 7) + action.delta)) }
            : c,
        ),
      }
    case 'import':
      return action.state
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const migrated = migrate(JSON.parse(raw))
      if (migrated) return migrated
    }
  } catch {
    // corrupt storage → start fresh
  }
  return EMPTY
}

const StoreCtx = createContext<{ state: State; dispatch: Dispatch<Action>; saveFailed: boolean } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    // private-browsing mode and full-storage devices throw here; never let that
    // take the app down — the ledger stays usable, we just warn it isn't saved
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [state])
  return <StoreCtx.Provider value={{ state, dispatch, saveFailed }}>{children}</StoreCtx.Provider>
}

export function useStore() {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
