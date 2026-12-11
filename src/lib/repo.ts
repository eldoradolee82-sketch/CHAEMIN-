import type { CostPiece, Inquiry, Order, Quote, Settings, SharedOffer, StudioData } from './types'
import { buildSampleStudio, samplePieces, sampleSettings } from './sample'

/**
 * The storage boundary.
 *
 * demo  — one browser, localStorage. No AWS account needed, which is how the
 *         prototype runs today and how the sample studio stays alive offline.
 * cloud — the same interface over the Amplify Gen 3 Data API (managed Postgres
 *         behind PostgREST, one publishable key, RLS on the owner column).
 *
 * The UI never knows which one it is talking to.
 */

export type RepoMode = 'demo' | 'cloud'

export type LoadResult = { data: StudioData; needsSeed: boolean }

export type AuthUser = { id: string; email: string }

export type Repo = {
  mode: RepoMode
  load(): Promise<LoadResult>
  seed(data: StudioData): Promise<StudioData>
  saveSettings(settings: Settings): Promise<void>
  saveInquiry(inquiry: Inquiry): Promise<void>
  saveQuote(quote: Quote): Promise<void>
  saveOrder(order: Order): Promise<void>
  loadPublicPiece(slug: string): Promise<CostPiece | null>
  createShare(offer: SharedOffer): Promise<void>
  loadSharedOffer(id: string): Promise<SharedOffer | null>
  signIn(email: string, password: string): Promise<{ error?: string }>
  signUp(email: string, password: string, name: string): Promise<{ error?: string }>
  signOut(): Promise<void>
  currentUser(): Promise<AuthUser | null>
}

const STORAGE_KEY = 'somssi.studio.v1'

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/* ------------------------------------------------------------------ demo */

class LocalRepo implements Repo {
  mode: RepoMode = 'demo'

  async load(): Promise<LoadResult> {
    if (typeof window === 'undefined') return { data: buildSampleStudio(), needsSeed: true }
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { data: buildSampleStudio(), needsSeed: true }
    try {
      const parsed = JSON.parse(raw) as StudioData
      return { data: parsed, needsSeed: false }
    } catch {
      return { data: buildSampleStudio(), needsSeed: true }
    }
  }

  async seed(data: StudioData): Promise<StudioData> {
    const copy = clone(data)
    this.write(copy)
    return copy
  }

  private write(data: StudioData) {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }

  private read(): StudioData {
    if (typeof window === 'undefined') return buildSampleStudio()
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return buildSampleStudio()
    try {
      return JSON.parse(raw) as StudioData
    } catch {
      return buildSampleStudio()
    }
  }

  async saveSettings(settings: Settings) {
    const data = this.read()
    data.settings = settings
    this.write(data)
  }

  async saveInquiry(inquiry: Inquiry) {
    const data = this.read()
    const i = data.inquiries.findIndex((x) => x.id === inquiry.id)
    if (i >= 0) data.inquiries[i] = inquiry
    else data.inquiries.unshift(inquiry)
    this.write(data)
  }

  async saveQuote(quote: Quote) {
    const data = this.read()
    const i = data.quotes.findIndex((x) => x.id === quote.id)
    if (i >= 0) data.quotes[i] = quote
    else data.quotes.unshift(quote)
    this.write(data)
  }

  async saveOrder(order: Order) {
    const data = this.read()
    const i = data.orders.findIndex((x) => x.id === order.id)
    if (i >= 0) data.orders[i] = order
    else data.orders.unshift(order)
    this.write(data)
  }

  async loadPublicPiece(slug: string) {
    const data = this.read()
    return data.pieces.find((p) => p.slug === slug && p.published) ?? null
  }

  async createShare(offer: SharedOffer) {
    if (typeof window === 'undefined') return
    const raw = window.localStorage.getItem('somssi.shares.v1')
    const map = raw ? (JSON.parse(raw) as Record<string, SharedOffer>) : {}
    map[offer.id] = offer
    window.localStorage.setItem('somssi.shares.v1', JSON.stringify(map))
  }

  async loadSharedOffer(id: string) {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('somssi.shares.v1')
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, SharedOffer>
    return map[id] ?? null
  }

  async signIn() {
    return {}
  }  async signUp() {
    return {}
  }
  async signOut() {}
  async currentUser() {
    return { id: 'demo-maker', email: 'studio@demo.local' }
  }
}

/* ----------------------------------------------------------------- cloud */

type Backend = {
  from: (table: string) => any
  auth: {
    signIn: { email: (args: { email: string; password: string }) => Promise<{ error?: { message: string } }> }
    signUp: {
      email: (args: { email: string; password: string; name: string }) => Promise<{ error?: { message: string } }>
    }
    signOut: () => Promise<{ error?: { message: string } }>
    getSession: () => Promise<{ data?: { session?: { user?: { id: string; email: string } } } }>
  }
}

class CloudRepo implements Repo {
  mode: RepoMode = 'cloud'
  private client?: Backend

  constructor(private url: string, private key: string) {}

  private async backend(): Promise<Backend> {
    if (!this.client) {
      const { createClient } = await import('@aws-amplifygen3/backend-client-js')
      this.client = createClient(this.url, this.key) as unknown as Backend
    }
    return this.client
  }

  async currentUser(): Promise<AuthUser | null> {
    const backend = await this.backend()
    const { data } = await backend.auth.getSession()
    const user = data?.session?.user
    return user ? { id: user.id, email: user.email } : null
  }

  async signIn(email: string, password: string) {
    const backend = await this.backend()
    const { error } = await backend.auth.signIn.email({ email, password })
    return error ? { error: error.message } : {}
  }

  async signUp(email: string, password: string, name: string) {
    const backend = await this.backend()
    const { error } = await backend.auth.signUp.email({ email, password, name })
    return error ? { error: error.message } : {}
  }

  async signOut() {
    const backend = await this.backend()
    await backend.auth.signOut()
  }

  async load(): Promise<LoadResult> {
    const backend = await this.backend()
    const studio = await backend.from('studios').select('*').limit(1).maybeSingle()
    if (studio.error) throw new Error(`${studio.error.code ?? ''} ${studio.error.message ?? ''}`.trim())
    if (!studio.data) return { data: buildSampleStudio(), needsSeed: true }

    const [pieces, inquiries, quotes, orders] = await Promise.all([
      backend.from('pieces').select('*').order('created_at', { ascending: true }),
      backend.from('inquiries').select('*').order('received_at', { ascending: false }),
      backend.from('quotes').select('*').order('created_at', { ascending: false }),
      backend.from('orders').select('*').order('created_at', { ascending: false }),
    ])

    return {
      needsSeed: false,
      data: {
        settings: rowToSettings(studio.data),
        pieces: (pieces.data ?? []).map(rowToPiece),
        inquiries: (inquiries.data ?? []).map(rowToInquiry),
        quotes: (quotes.data ?? []).map(rowToQuote),
        orders: (orders.data ?? []).map(rowToOrder),
      },
    }
  }

  async seed(data: StudioData): Promise<StudioData> {
    const backend = await this.backend()
    const user = await this.currentUser()
    if (!user) throw new Error('Sign in before seeding a studio.')

    // the cloud has its own ids; references are rewritten to match
    const id = () => crypto.randomUUID()
    const studioId = id()
    const pieceIds = new Map(data.pieces.map((p) => [p.id, id()]))
    const inquiryIds = new Map(data.inquiries.map((i) => [i.id, id()]))
    const quoteIds = new Map(data.quotes.map((q) => [q.id, id()]))
    const orderIds = new Map(data.orders.map((o) => [o.id, id()]))

    const settings: Settings = { ...data.settings, id: studioId }
    const pieces = data.pieces.map((p) => ({ ...p, id: pieceIds.get(p.id)! }))
    const inquiries = data.inquiries.map((i) => ({
      ...i,
      id: inquiryIds.get(i.id)!,
      pieceId: i.pieceId ? pieceIds.get(i.pieceId) : undefined,
    }))
    const quotes = data.quotes.map((q) => ({
      ...q,
      id: quoteIds.get(q.id)!,
      inquiryId: inquiryIds.get(q.inquiryId) ?? q.inquiryId,
    }))
    const orders = data.orders.map((o) => ({
      ...o,
      id: orderIds.get(o.id)!,
      inquiryId: inquiryIds.get(o.inquiryId) ?? o.inquiryId,
      quoteId: quoteIds.get(o.quoteId) ?? o.quoteId,
    }))

    const write = async (table: string, row: Record<string, unknown>) => {
      const { error } = await backend.from(table).insert(row).select()
      if (error) throw new Error(`${table}: ${error.code ?? ''} ${error.message ?? ''}`.trim())
    }

    await write('studios', settingsToRow(settings))
    for (const p of pieces) await write('pieces', pieceToRow(p))
    for (const i of inquiries) await write('inquiries', inquiryToRow(i))
    for (const q of quotes) await write('quotes', quoteToRow(q))
    for (const o of orders) await write('orders', orderToRow(o))

    return { settings, pieces, inquiries, quotes, orders }
  }

  async saveSettings(settings: Settings) {
    const backend = await this.backend()
    const { error } = await backend.from('studios').upsert(settingsToRow(settings), { onConflict: 'id' })
    if (error) throw new Error(error.message)
  }

  async saveInquiry(inquiry: Inquiry) {
    const backend = await this.backend()
    const { error } = await backend.from('inquiries').upsert(inquiryToRow(inquiry), { onConflict: 'id' })
    if (error) throw new Error(error.message)
  }

  async saveQuote(quote: Quote) {
    const backend = await this.backend()
    const { error } = await backend.from('quotes').upsert(quoteToRow(quote), { onConflict: 'id' })
    if (error) throw new Error(error.message)
  }

  async saveOrder(order: Order) {
    const backend = await this.backend()
    const { error } = await backend.from('orders').upsert(orderToRow(order), { onConflict: 'id' })
    if (error) throw new Error(error.message)
  }

  async loadPublicPiece(slug: string): Promise<CostPiece | null> {
    const backend = await this.backend()
    const { data, error } = await backend
      .from('pieces')
      .select('*')
      .eq('slug', slug)
      .eq('published', true)
      .maybeSingle()
    if (error || !data) return null
    return rowToPiece(data)
  }

  async createShare(offer: SharedOffer) {
    const backend = await this.backend()
    const { error } = await backend
      .from('shares')
      .insert({ id: offer.id, payload: offer, created_at: offer.createdAt })
      .select()
    if (error) throw new Error(error.message)
  }

  async loadSharedOffer(id: string): Promise<SharedOffer | null> {
    const backend = await this.backend()
    const { data, error } = await backend.from('shares').select('payload').eq('id', id).maybeSingle()
    if (error || !data) return null
    return json(data.payload, null) as SharedOffer | null
  }
}

/* --------------------------------------------------------------- mapping */

const settingsToRow = (s: Settings) => ({
  id: s.id,
  studio_name: s.studioName,
  maker_name: s.makerName,
  hourly_rate_krw: s.hourlyRateKrw,
  overhead_pct: s.overheadPct,
  contingency_pct: s.contingencyPct,
  target_margin_pct: s.targetMarginPct,
  min_margin_pct: s.minMarginPct,
  commission_pct: s.commissionPct,
  vat_pct: s.vatPct,
  usd_krw: s.usdKrw,
  focus_hours_per_day: s.focusHoursPerDay,
  currency_display: s.currencyDisplay,
  deposit_pct: s.depositPct,
  default_lead_time_days: s.defaultLeadTimeDays,
  bench_time_hold_days: s.benchTimeHoldDays,
})

const rowToSettings = (r: any): Settings => ({
  id: r.id,
  studioName: r.studio_name,
  makerName: r.maker_name,
  hourlyRateKrw: Number(r.hourly_rate_krw),
  overheadPct: Number(r.overhead_pct),
  contingencyPct: Number(r.contingency_pct),
  targetMarginPct: Number(r.target_margin_pct),
  minMarginPct: Number(r.min_margin_pct),
  commissionPct: Number(r.commission_pct),
  vatPct: Number(r.vat_pct),
  usdKrw: Number(r.usd_krw),
  focusHoursPerDay: Number(r.focus_hours_per_day),
  currencyDisplay: r.currency_display ?? 'KRW',
  depositPct: Number(r.deposit_pct),
  defaultLeadTimeDays: Number(r.default_lead_time_days),
  benchTimeHoldDays: Number(r.bench_time_hold_days),
})

const pieceToRow = (p: CostPiece) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  name_en: p.nameEn,
  medium: p.medium,
  dimensions: p.dimensions,
  edition_size: p.editionSize,
  materials: p.materials,
  steps: p.steps,
  logistics_krw_per_crate: p.logisticsKrwPerCrate,
  units_per_crate: p.unitsPerCrate,
  price_band_krw: p.priceBandKrw,
  story: p.story,
  published: p.published,
})

const rowToPiece = (r: any): CostPiece => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  nameEn: r.name_en,
  medium: r.medium,
  dimensions: r.dimensions,
  editionSize: Number(r.edition_size),
  materials: typeof r.materials === 'string' ? JSON.parse(r.materials) : (r.materials ?? []),
  steps: typeof r.steps === 'string' ? JSON.parse(r.steps) : (r.steps ?? []),
  logisticsKrwPerCrate: Number(r.logistics_krw_per_crate),
  unitsPerCrate: Number(r.units_per_crate),
  priceBandKrw: typeof r.price_band_krw === 'string' ? JSON.parse(r.price_band_krw) : (r.price_band_krw ?? [0, 0]),
  story: r.story ?? '',
  published: Boolean(r.published),
})

const inquiryToRow = (i: Inquiry) => ({
  id: i.id,
  buyer_name: i.buyerName,
  buyer_org: i.buyerOrg,
  buyer_email: i.buyerEmail,
  channel: i.channel,
  received_at: i.receivedAt,
  raw_text: i.rawText,
  status: i.status,
  brief: i.brief ?? null,
  piece_id: i.pieceId ?? null,
})

const rowToInquiry = (r: any): Inquiry => ({
  id: r.id,
  buyerName: r.buyer_name,
  buyerOrg: r.buyer_org,
  buyerEmail: r.buyer_email ?? '',
  channel: r.channel,
  receivedAt: r.received_at,
  rawText: r.raw_text,
  status: r.status,
  brief: typeof r.brief === 'string' ? JSON.parse(r.brief) : (r.brief ?? undefined),
  pieceId: r.piece_id ?? undefined,
})

const quoteToRow = (q: Quote) => ({
  id: q.id,
  inquiry_id: q.inquiryId,
  version: q.version,
  created_at: q.createdAt,
  language: q.language,
  quantity: q.quantity,
  urgency: q.urgency,
  size_factor: q.sizeFactor,
  price_krw: q.priceKrw,
  floor_krw: q.floorKrw,
  recommended_krw: q.recommendedKrw,
  cost_krw: q.costKrw,
  margin_pct: q.marginPct,
  effective_hourly_krw: q.effectiveHourlyKrw,
  labor_hours: q.laborHours,
  lines: q.lines,
  checks: q.checks,
  status: q.status,
  letter: q.letter,
  letter_edited: q.letterEdited,
  history: q.history,
})

const json = (v: unknown, fallback: unknown) =>
  typeof v === 'string' ? JSON.parse(v) : (v ?? fallback)

const rowToQuote = (r: any): Quote => ({
  id: r.id,
  inquiryId: r.inquiry_id,
  version: Number(r.version),
  createdAt: r.created_at,
  language: r.language,
  quantity: Number(r.quantity),
  urgency: Number(r.urgency),
  sizeFactor: Number(r.size_factor),
  priceKrw: Number(r.price_krw),
  floorKrw: Number(r.floor_krw),
  recommendedKrw: Number(r.recommended_krw),
  costKrw: Number(r.cost_krw),
  marginPct: Number(r.margin_pct),
  effectiveHourlyKrw: Number(r.effective_hourly_krw),
  laborHours: Number(r.labor_hours),
  lines: json(r.lines, []) as Quote['lines'],
  checks: json(r.checks, []) as Quote['checks'],
  status: r.status,
  letter: r.letter ?? '',
  letterEdited: Boolean(r.letter_edited),
  history: json(r.history, []) as Quote['history'],
})

const orderToRow = (o: Order) => ({
  id: o.id,
  inquiry_id: o.inquiryId,
  quote_id: o.quoteId,
  title: o.title,
  buyer_org: o.buyerOrg,
  stage: o.stage,
  deposit_krw: o.depositKrw,
  due_date: o.dueDate || null,
  steps: o.steps,
  docs: o.docs,
})

const rowToOrder = (r: any): Order => ({
  id: r.id,
  inquiryId: r.inquiry_id,
  quoteId: r.quote_id,
  title: r.title,
  buyerOrg: r.buyer_org,
  stage: r.stage,
  depositKrw: Number(r.deposit_krw),
  dueDate: r.due_date,
  steps: json(r.steps, []) as Order['steps'],
  docs: json(r.docs, []) as Order['docs'],
})

/* ------------------------------------------------------------------ pick */

let singleton: Repo | undefined

export function getRepo(): Repo {
  if (singleton) return singleton
  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  singleton = url && key ? new CloudRepo(url, key) : new LocalRepo()
  return singleton
}

export { LocalRepo, CloudRepo, samplePieces, sampleSettings }
