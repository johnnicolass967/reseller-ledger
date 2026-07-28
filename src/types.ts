export interface Product {
  id: string
  name: string
}

export interface Purchase {
  id: string
  date: string // ISO
  grams: number
  totalCost: number
  productId: string
}

export interface Client {
  id: string
  name: string
  /** days before an unpaid sale counts as overdue; default 7 */
  dueDays?: number
}

export interface Sale {
  id: string
  date: string // ISO
  grams: number
  pricePerGram: number
  clientId: string
  paid: boolean
  paidDate?: string
  /** avg cost/g at the moment of sale — snapshot so profit never changes later */
  costPerGramAtSale: number
  productId: string
}
