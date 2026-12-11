import type { CostPiece, CostSettings, GuardCheck, QuoteLine } from './pricing'
import type { Brief, Lang } from './extract'

export type { CostPiece, CostSettings, GuardCheck, QuoteLine, Brief, Lang }

export type Settings = CostSettings & {
  id: string
  currencyDisplay: 'KRW' | 'USD'
  depositPct: number
  defaultLeadTimeDays: number
  benchTimeHoldDays: number
}

export type InquiryStatus = 'new' | 'read' | 'quoted' | 'approved' | 'won' | 'lost'

export type Inquiry = {
  id: string
  buyerName: string
  buyerOrg: string
  buyerEmail: string
  channel: 'email' | 'whatsapp' | 'instagram' | 'form'
  receivedAt: string
  rawText: string
  status: InquiryStatus
  brief?: Brief
  pieceId?: string
}

export type QuoteStatus = 'draft' | 'approved' | 'sent' | 'accepted' | 'declined'

export type Quote = {
  id: string
  inquiryId: string
  version: number
  createdAt: string
  language: Lang
  quantity: number
  urgency: number
  sizeFactor: number
  priceKrw: number
  floorKrw: number
  recommendedKrw: number
  costKrw: number
  marginPct: number
  effectiveHourlyKrw: number
  laborHours: number
  lines: QuoteLine[]
  checks: GuardCheck[]
  status: QuoteStatus
  letter: string
  letterEdited: boolean
  /** true when the price moved after the letter was edited: regenerate before sending */
  letterStale?: boolean
  /** the id of the immutable snapshot a buyer can open without an account */
  shareId?: string
  history: { at: string; note: string }[]
}

export type OrderStep = { id: string; name: string; hours: number; done: boolean; doneAt?: string }

export type Order = {
  id: string
  inquiryId: string
  quoteId: string
  title: string
  buyerOrg: string
  stage: 'deposit' | 'making' | 'finishing' | 'crating' | 'shipped'
  depositKrw: number
  dueDate: string
  steps: OrderStep[]
  docs: { id: string; name: string; done: boolean }[]
}

export type StudioData = {
  settings: Settings
  pieces: CostPiece[]
  inquiries: Inquiry[]
  quotes: Quote[]
  orders: Order[]
}

/**
 * What a buyer opens from a link: a frozen copy of the proposal, readable with
 * no account. It is a snapshot on purpose — a price the buyer has seen cannot
 * change underneath them when the maker edits the studio's cost model.
 */
export type SharedOffer = {
  id: string
  createdAt: string
  lang: Lang
  letter: string
  buyerOrg: string
  buyerName: string
  pieceName: string
  dimensions: string
  medium: string
  editionSize: number
  quantity: number
  story: string
  priceKrw: number
  vatPct: number
  laborHours: number
  makerName: string
  studioName: string
  materials: { name: string; origin: string }[]
}
