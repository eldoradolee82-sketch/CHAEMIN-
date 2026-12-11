'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Brief, CostPiece, Inquiry, Lang, Order, Quote, Settings, StudioData } from './types'
import { priceQuote } from './pricing'
import { composeLetter } from './letters'
import { matchPiece, parseInquiry } from './extract'
import { getRepo } from './repo'
import { buildSampleStudio, sampleSettings } from './sample'

type Busy = 'reading' | 'writing' | null

type StudioContextValue = {
  data: StudioData
  status: 'loading' | 'ready'
  mode: 'demo' | 'cloud'
  user: { id: string; email: string } | null
  busy: Busy
  error: string | null
  notice: string | null
  clearError: () => void
  clearNotice: () => void
  pieceById: (id?: string) => CostPiece | undefined
  latestQuote: (inquiryId: string) => Quote | undefined
  orderForQuote: (quoteId: string) => Order | undefined
  readInquiry: (id: string, useAi: boolean) => Promise<void>
  addInquiry: (input: { buyerName: string; buyerOrg: string; buyerEmail: string; rawText: string; channel: Inquiry['channel'] }) => Promise<string | undefined>
  updateBrief: (id: string, patch: Partial<Brief>) => Promise<void>
  setInquiryPiece: (id: string, pieceId: string) => Promise<void>
  buildQuote: (inquiryId: string) => Promise<string | undefined>
  reviseQuote: (quoteId: string, patch: Partial<Pick<Quote, 'priceKrw' | 'urgency' | 'sizeFactor' | 'quantity' | 'language'>>) => Promise<void>
  writeLetter: (quoteId: string, lang: Lang, useAi: boolean) => Promise<void>
  setLetter: (quoteId: string, text: string) => Promise<void>
  approveQuote: (quoteId: string) => Promise<boolean>
  toggleOrderStep: (orderId: string, stepId: string) => Promise<void>
  toggleOrderDoc: (orderId: string, docId: string) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  resetStudio: () => Promise<void>
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string, name: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const StudioContext = createContext<StudioContextValue | null>(null)

const nowIso = () => new Date().toISOString()
const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}`

const money = (v: number) => `₩${Math.round(v).toLocaleString('en-US')}`

export function StudioProvider({ children }: { children: ReactNode }) {
  const repoRef = useRef(getRepo())
  const repo = repoRef.current

  const [data, setData] = useState<StudioData>(() => buildSampleStudio())
  const [status, setStatus] = useState<'loading' | 'ready'>('loading')
  const [user, setUser] = useState<{ id: string; email: string } | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const commit = useCallback((next: StudioData) => setData(next), [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const who = await repo.currentUser()
        if (!cancelled) setUser(who)
        if (repo.mode === 'cloud' && !who) {
          setStatus('ready')
          return
        }
        const loaded = await repo.load()
        if (cancelled) return
        if (loaded.needsSeed) {
          const seeded = await repo.seed(loaded.data)
          if (!cancelled) setData(seeded)
        } else {
          setData(loaded.data)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'The studio could not be loaded.')
      } finally {
        if (!cancelled) setStatus('ready')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [repo])

  const pieceById = useCallback((id?: string) => data.pieces.find((p) => p.id === id), [data.pieces])

  const latestQuote = useCallback(
    (inquiryId: string) =>
      data.quotes
        .filter((q) => q.inquiryId === inquiryId)
        .sort((a, b) => b.version - a.version)[0],
    [data.quotes],
  )

  const orderForQuote = useCallback((quoteId: string) => data.orders.find((o) => o.quoteId === quoteId), [data.orders])

  const addInquiry = useCallback(
    async (input: { buyerName: string; buyerOrg: string; buyerEmail: string; rawText: string; channel: Inquiry['channel'] }) => {
      const inquiry: Inquiry = {
        id: newId(),
        buyerName: input.buyerName || 'Unknown buyer',
        buyerOrg: input.buyerOrg || 'Direct enquiry',
        buyerEmail: input.buyerEmail,
        channel: input.channel,
        receivedAt: nowIso(),
        rawText: input.rawText,
        status: 'new',
      }
      commit({ ...data, inquiries: [inquiry, ...data.inquiries] })
      await repo.saveInquiry(inquiry)
      setNotice('Enquiry added. Read it to build the brief.')
      return inquiry.id
    },
    [commit, data, repo],
  )

  const readInquiry = useCallback(
    async (id: string, useAi: boolean) => {
      const inquiry = data.inquiries.find((i) => i.id === id)
      if (!inquiry) return
      setBusy('reading')
      setError(null)
      let brief: Brief | undefined
      if (useAi) {
        try {
          const res = await fetch('/api/read-inquiry', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: inquiry.rawText, pieces: data.pieces.map((p) => p.nameEn) }),
          })
          const json = (await res.json()) as { ok: boolean; brief?: Brief; message?: string }
          if (json.ok && json.brief) brief = { ...json.brief, extractedBy: 'bedrock' }
        } catch {
          brief = undefined
        }
      }
      if (!brief) brief = parseInquiry(inquiry.rawText)
      const piece = matchPiece(brief, data.pieces)
      const next: Inquiry = { ...inquiry, brief, pieceId: piece?.id ?? inquiry.pieceId, status: inquiry.status === 'new' ? 'read' : inquiry.status }
      const nextData: StudioData = { ...data, inquiries: data.inquiries.map((i) => (i.id === id ? next : i)) }
      commit(nextData)
      await repo.saveInquiry(next)
      setNotice(
        brief.extractedBy === 'bedrock'
          ? 'Read with Bedrock. Check the fields before you price it.'
          : 'Read offline — the model is not connected here. Check the fields before you price it.',
      )
      setBusy(null)
    },
    [commit, data, repo],
  )

  const updateBrief = useCallback(
    async (id: string, patch: Partial<Brief>) => {
      const inquiry = data.inquiries.find((i) => i.id === id)
      if (!inquiry?.brief) return
      const next: Inquiry = { ...inquiry, brief: { ...inquiry.brief, ...patch } }
      commit({ ...data, inquiries: data.inquiries.map((i) => (i.id === id ? next : i)) })
      await repo.saveInquiry(next)
    },
    [commit, data, repo],
  )

  const setInquiryPiece = useCallback(
    async (id: string, pieceId: string) => {
      const inquiry = data.inquiries.find((i) => i.id === id)
      if (!inquiry) return
      const next: Inquiry = { ...inquiry, pieceId }
      commit({ ...data, inquiries: data.inquiries.map((i) => (i.id === id ? next : i)) })
      await repo.saveInquiry(next)
    },
    [commit, data, repo],
  )

  const buildQuote = useCallback(
    async (inquiryId: string) => {
      const inquiry = data.inquiries.find((i) => i.id === inquiryId)
      if (!inquiry?.brief) {
        setError('Read the message first — a quote needs a brief.')
        return undefined
      }
      const piece = pieceById(inquiry.pieceId) ?? data.pieces[0]
      if (!piece) return undefined

      const previous = data.quotes.filter((q) => q.inquiryId === inquiryId)
      const version = previous.reduce((max, q) => Math.max(max, q.version), 0) + 1
      const breakdown = priceQuote({
        piece,
        quantity: inquiry.brief.quantity,
        urgency: 1,
        sizeFactor: 1,
        settings: data.settings,
        deadline: inquiry.brief.deadline,
      })

      const quote: Quote = {
        id: newId(),
        inquiryId,
        version,
        createdAt: nowIso(),
        language: inquiry.brief.language,
        quantity: inquiry.brief.quantity,
        urgency: 1,
        sizeFactor: 1,
        priceKrw: breakdown.priceKrw,
        floorKrw: breakdown.floorKrw,
        recommendedKrw: breakdown.recommendedKrw,
        costKrw: breakdown.costKrw,
        marginPct: breakdown.marginPct,
        effectiveHourlyKrw: breakdown.effectiveHourlyKrw,
        laborHours: breakdown.laborHours,
        lines: breakdown.lines,
        checks: breakdown.checks,
        status: 'draft',
        letter: '',
        letterEdited: false,
        history: [{ at: nowIso(), note: `v${version} drafted from the ledger` }],
      }
      quote.letter = composeLetter({
        lang: quote.language,
        brief: inquiry.brief,
        piece,
        quote,
        settings: data.settings,
        buyerName: inquiry.buyerName,
        buyerOrg: inquiry.buyerOrg,
      })

      const nextInquiry: Inquiry = { ...inquiry, status: 'quoted', pieceId: piece.id }
      commit({
        ...data,
        quotes: [quote, ...data.quotes],
        inquiries: data.inquiries.map((i) => (i.id === inquiryId ? nextInquiry : i)),
      })
      await Promise.all([repo.saveQuote(quote), repo.saveInquiry(nextInquiry)])
      setNotice(`Quote v${version} built from the ledger.`)
      return quote.id
    },
    [commit, data, pieceById, repo],
  )

  const reviseQuote = useCallback(
    async (quoteId: string, patch: Partial<Pick<Quote, 'priceKrw' | 'urgency' | 'sizeFactor' | 'quantity' | 'language'>>) => {
      const quote = data.quotes.find((q) => q.id === quoteId)
      if (!quote) return
      const inquiry = data.inquiries.find((i) => i.id === quote.inquiryId)
      const piece = pieceById(inquiry?.pieceId)
      if (!inquiry?.brief || !piece) return

      const next: Quote = { ...quote, ...patch }
      const breakdown = priceQuote({
        piece,
        quantity: next.quantity,
        urgency: next.urgency,
        sizeFactor: next.sizeFactor,
        settings: data.settings,
        deadline: inquiry.brief.deadline,
        priceOverrideKrw: patch.priceKrw ?? quote.priceKrw,
      })

      const priceMoved = breakdown.priceKrw !== quote.priceKrw
      next.priceKrw = breakdown.priceKrw
      next.floorKrw = breakdown.floorKrw
      next.recommendedKrw = breakdown.recommendedKrw
      next.costKrw = breakdown.costKrw
      next.marginPct = breakdown.marginPct
      next.effectiveHourlyKrw = breakdown.effectiveHourlyKrw
      next.laborHours = breakdown.laborHours
      next.lines = breakdown.lines
      next.checks = breakdown.checks
      next.history = [
        ...quote.history,
        {
          at: nowIso(),
          note: priceMoved
            ? `price moved ${money(quote.priceKrw)} → ${money(breakdown.priceKrw)}${quote.letterEdited ? ' (letter needs regenerating)' : ''}`
            : `settings recomputed at ${money(breakdown.priceKrw)}`,
        },
      ]
      if (quote.letterEdited) {
        next.letterStale = priceMoved
      } else {
        next.letter = composeLetter({
          lang: next.language,
          brief: inquiry.brief,
          piece,
          quote: next,
          settings: data.settings,
          buyerName: inquiry.buyerName,
          buyerOrg: inquiry.buyerOrg,
        })
        next.letterStale = false
      }

      commit({ ...data, quotes: data.quotes.map((q) => (q.id === quoteId ? next : q)) })
      await repo.saveQuote(next)
    },
    [commit, data, pieceById, repo],
  )

  const writeLetter = useCallback(
    async (quoteId: string, lang: Lang, useAi: boolean) => {
      const quote = data.quotes.find((q) => q.id === quoteId)
      if (!quote) return
      const inquiry = data.inquiries.find((i) => i.id === quote.inquiryId)
      const piece = pieceById(inquiry?.pieceId)
      if (!inquiry?.brief || !piece) return

      const base = { ...quote, language: lang }
      let letter = ''
      if (useAi) {
        setBusy('writing')
        try {
          const res = await fetch('/api/write-letter', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              lang,
              buyerName: inquiry.buyerName,
              buyerOrg: inquiry.buyerOrg,
              piece: { name: piece.name, dimensions: piece.dimensions, editionSize: piece.editionSize, materials: piece.materials, story: piece.story },
              quote: { priceKrw: base.priceKrw, quantity: base.quantity, laborHours: base.laborHours, vatPct: data.settings.vatPct },
              settings: data.settings,
              draft: composeLetter({
                lang,
                brief: inquiry.brief,
                piece,
                quote: base,
                settings: data.settings,
                buyerName: inquiry.buyerName,
                buyerOrg: inquiry.buyerOrg,
              }),
            }),
          })
          const json = (await res.json()) as { ok: boolean; text?: string }
          if (json.ok && json.text) letter = json.text
        } catch {
          letter = ''
        }
        setBusy(null)
      }
      if (!letter) {
        letter = composeLetter({
          lang,
          brief: inquiry.brief,
          piece,
          quote: base,
          settings: data.settings,
          buyerName: inquiry.buyerName,
          buyerOrg: inquiry.buyerOrg,
        })
      }
      const next: Quote = {
        ...base,
        letter,
        letterEdited: false,
        letterStale: false,
        history: [...quote.history, { at: nowIso(), note: `letter written in ${lang}` }],
      }
      commit({ ...data, quotes: data.quotes.map((q) => (q.id === quoteId ? next : q)) })
      await repo.saveQuote(next)
    },
    [commit, data, pieceById, repo],
  )

  const setLetter = useCallback(
    async (quoteId: string, text: string) => {
      const quote = data.quotes.find((q) => q.id === quoteId)
      if (!quote) return
      const next: Quote = { ...quote, letter: text, letterEdited: true }
      commit({ ...data, quotes: data.quotes.map((q) => (q.id === quoteId ? next : q)) })
      await repo.saveQuote(next)
    },
    [commit, data, repo],
  )

  const approveQuote = useCallback(
    async (quoteId: string) => {
      const quote = data.quotes.find((q) => q.id === quoteId)
      if (!quote) return false
      const blocked = quote.checks.some((c) => c.level === 'block')
      if (blocked) {
        setError('This quote is under your floor. Fix the price before it can be issued.')
        return false
      }
      const inquiry = data.inquiries.find((i) => i.id === quote.inquiryId)
      const piece = pieceById(inquiry?.pieceId)
      if (!inquiry || !piece) return false
      if (data.orders.some((o) => o.quoteId === quoteId)) return true

      const approved: Quote = {
        ...quote,
        status: 'approved',
        history: [...quote.history, { at: nowIso(), note: 'approved by the maker' }],
      }

      // An immutable snapshot for the buyer's link: no account, and no way for a
      // later change to the cost model to move a price the buyer has already seen.
      const shareId = newId()
      try {
        await repo.createShare({
          id: shareId,
          createdAt: nowIso(),
          lang: quote.language,
          letter: quote.letter,
          buyerOrg: inquiry.buyerOrg,
          buyerName: inquiry.buyerName,
          pieceName: piece.name,
          dimensions: piece.dimensions,
          medium: piece.medium,
          editionSize: piece.editionSize,
          quantity: quote.quantity,
          story: piece.story,
          priceKrw: quote.priceKrw,
          vatPct: data.settings.vatPct,
          laborHours: quote.laborHours,
          makerName: data.settings.makerName,
          studioName: data.settings.studioName,
          materials: piece.materials.map((m) => ({ name: m.name, origin: m.origin })),
        })
        approved.shareId = shareId
      } catch {
        // the quote still stands if the snapshot could not be written; the link is optional
      }
      const order: Order = {
        id: newId(),
        inquiryId: quote.inquiryId,
        quoteId: quote.id,
        title: `${piece.name}${quote.quantity > 1 ? ` × ${quote.quantity}` : ''}`,
        buyerOrg: inquiry.buyerOrg,
        stage: 'deposit',
        depositKrw: Math.round(quote.priceKrw * data.settings.depositPct),
        dueDate: inquiry.brief?.deadline ?? '',
        steps: [
          ...piece.steps.map((s) => ({
            id: `st-${s.id}`,
            name: s.name,
            hours: Math.round(s.hoursPerUnit * s.skillFactor * quote.quantity),
            done: false,
          })),
          { id: 'st-photo', name: 'Photograph and condition report', hours: 3, done: false },
          { id: 'st-crate', name: 'Build and line the crate', hours: 6, done: false },
          { id: 'st-docs', name: 'Customs paperwork and handover', hours: 3, done: false },
        ],
        docs: [
          { id: 'doc-provenance', name: 'Certificate of provenance', done: false },
          { id: 'doc-invoice', name: 'Commercial invoice', done: false },
          { id: 'doc-packing', name: 'Packing list', done: false },
          { id: 'doc-condition', name: 'Condition report', done: false },
        ],
      }
      const nextInquiry: Inquiry = { ...inquiry, status: 'approved' }

      commit({
        ...data,
        quotes: data.quotes.map((q) => (q.id === quoteId ? approved : q)),
        orders: [order, ...data.orders],
        inquiries: data.inquiries.map((i) => (i.id === inquiry.id ? nextInquiry : i)),
      })
      await Promise.all([repo.saveQuote(approved), repo.saveOrder(order), repo.saveInquiry(nextInquiry)])
      setNotice('Approved. The order is on the bench list and the deposit invoice is ready.')
      return true
    },
    [commit, data, pieceById, repo],
  )

  const toggleOrderStep = useCallback(
    async (orderId: string, stepId: string) => {
      const order = data.orders.find((o) => o.id === orderId)
      if (!order) return
      const steps = order.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done, doneAt: !s.done ? new Date().toISOString().slice(0, 10) : undefined } : s))
      const doneCount = steps.filter((s) => s.done).length
      const stage: Order['stage'] =
        doneCount === steps.length ? 'shipped' : doneCount >= steps.length - 3 ? 'crating' : doneCount > 0 ? 'making' : 'deposit'
      const next = { ...order, steps, stage }
      commit({ ...data, orders: data.orders.map((o) => (o.id === orderId ? next : o)) })
      await repo.saveOrder(next)
    },
    [commit, data, repo],
  )

  const toggleOrderDoc = useCallback(
    async (orderId: string, docId: string) => {
      const order = data.orders.find((o) => o.id === orderId)
      if (!order) return
      const docs = order.docs.map((d) => (d.id === docId ? { ...d, done: !d.done } : d))
      const next = { ...order, docs }
      commit({ ...data, orders: data.orders.map((o) => (o.id === orderId ? next : o)) })
      await repo.saveOrder(next)
    },
    [commit, data, repo],
  )

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...data.settings, ...patch }
      commit({ ...data, settings: next })
      await repo.saveSettings(next)
    },
    [commit, data, repo],
  )

  const resetStudio = useCallback(async () => {
    const fresh = await repo.seed(buildSampleStudio())
    commit(fresh)
    setNotice('Sample studio restored.')
  }, [commit, repo])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await repo.signIn(email, password)
      if (res.error) return res.error
      const who = await repo.currentUser()
      setUser(who)
      const loaded = await repo.load()
      commit(loaded.needsSeed ? await repo.seed(loaded.data) : loaded.data)
      return null
    },
    [commit, repo],
  )

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      const res = await repo.signUp(email, password, name)
      if (res.error) return res.error
      return signIn(email, password)
    },
    [repo, signIn],
  )

  const signOut = useCallback(async () => {
    await repo.signOut()
    setUser(null)
  }, [repo])

  const value = useMemo<StudioContextValue>(
    () => ({
      data,
      status,
      mode: repo.mode,
      user,
      busy,
      error,
      notice,
      clearError: () => setError(null),
      clearNotice: () => setNotice(null),
      pieceById,
      latestQuote,
      orderForQuote,
      readInquiry,
      addInquiry,
      updateBrief,
      setInquiryPiece,
      buildQuote,
      reviseQuote,
      writeLetter,
      setLetter,
      approveQuote,
      toggleOrderStep,
      toggleOrderDoc,
      updateSettings,
      resetStudio,
      signIn,
      signUp,
      signOut,
    }),
    [
      data,
      status,
      repo.mode,
      user,
      busy,
      error,
      notice,
      pieceById,
      latestQuote,
      orderForQuote,
      readInquiry,
      addInquiry,
      updateBrief,
      setInquiryPiece,
      buildQuote,
      reviseQuote,
      writeLetter,
      setLetter,
      approveQuote,
      toggleOrderStep,
      toggleOrderDoc,
      updateSettings,
      resetStudio,
      signIn,
      signUp,
      signOut,
    ],
  )

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}

export function useStudio() {
  const ctx = useContext(StudioContext)
  if (!ctx) throw new Error('useStudio must be used inside <StudioProvider>')
  return ctx
}

export { sampleSettings }
