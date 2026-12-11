'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { getRepo } from '@/lib/repo'
import { useStudio } from '@/lib/store'
import type { SharedOffer } from '@/lib/types'

const CURRENCY: Record<string, { code: string; rate: number; prefix: string }> = {
  en: { code: 'USD', rate: 1380, prefix: '$' },
  ar: { code: 'AED', rate: 368, prefix: 'AED ' },
  ja: { code: 'JPY', rate: 9.4, prefix: '¥' },
  zh: { code: 'CNY', rate: 190, prefix: 'CNY ' },
  ko: { code: 'KRW', rate: 1, prefix: '₩' },
}

export default function OfferPage() {
  const params = useParams<{ id: string }>()
  const { data } = useStudio()
  const [offer, setOffer] = useState<SharedOffer | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const id = params?.id ?? ''
      try {
        const shared = await getRepo().loadSharedOffer(id)
        if (shared) {
          if (!cancelled) setOffer(shared)
          return
        }
      } catch {
        // fall through to the studio's own copy
      }
      // the studio's own preview: build the same view from the live quote
      const quote = data.quotes.find((q) => q.id === id)
      const inquiry = quote ? data.inquiries.find((i) => i.id === quote.inquiryId) : undefined
      const piece = inquiry ? data.pieces.find((p) => p.id === inquiry.pieceId) : undefined
      if (quote && inquiry && piece) {
        if (!cancelled) {
          setOffer({
            id: quote.id,
            createdAt: quote.createdAt,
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
          return
        }
      }
      if (!cancelled) setOffer(null)
    })()
    return () => {
      cancelled = true
    }
  }, [data, params?.id])

  if (offer === undefined) return <p className="offer-page muted">Opening the proposal…</p>
  if (offer === null) {
    return (
      <div className="offer-page">
        <p className="eyebrow">Proposal</p>
        <h1>This link is not live</h1>
        <p className="lede" style={{ marginTop: 10 }}>
          The studio has not shared this proposal, or the link has been withdrawn. Write to the studio and ask for a fresh
          one.
        </p>
        <Link href="/" className="btn ghost" style={{ marginTop: 18 }}>
          Back to the studio
        </Link>
      </div>
    )
  }

  const c = CURRENCY[offer.lang] ?? CURRENCY.en
  const price = Math.round(offer.priceKrw / c.rate)
  const vat = Math.round(offer.priceKrw * offer.vatPct / c.rate)

  return (
    <div className="offer-page">
      <div className="row between no-print">
        <div className="wordmark">
          <span className="latin">{offer.studioName}</span>
          <span className="hangul">Proposal · {new Date(offer.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
        </div>
        <button className="btn ghost small" onClick={() => window.print()}>
          Print / PDF
        </button>
      </div>

      <div className="divider" />

      <p className="eyebrow">{offer.buyerOrg}</p>
      <h1 style={{ fontSize: 30 }}>{offer.pieceName}</h1>
      <p className="note" style={{ marginTop: 6 }}>
        <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
          {offer.dimensions} · {offer.medium} · edition of {offer.editionSize}
          {offer.quantity > 1 ? ` · ${offer.quantity} pieces` : ''}
        </span>
      </p>

      <div className="letter-body" dir={offer.lang === 'ar' ? 'rtl' : 'ltr'}>
        {offer.letter}
      </div>

      <div className="divider" />

      <div className="grid g2">
        <div>
          <p className="label">The price</p>
          <p className="mono" style={{ fontSize: 22 }}>
            {c.prefix}
            {price.toLocaleString('en-US')}
          </p>
          <p className="note">
            VAT {Math.round(offer.vatPct * 100)}% ({c.prefix}
            {vat.toLocaleString('en-US')}) is additional. Crating and freight are included to the destination named in the
            letter.
          </p>
        </div>
        <div>
          <p className="label">Provenance of this work</p>
          <table className="ledger">
            <tbody>
              {offer.materials.map((m) => (
                <tr key={m.name}>
                  <td className="small">{m.name}</td>
                  <td className="small muted">{m.origin}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note" style={{ marginTop: 8 }}>
            About {Math.round(offer.laborHours)} hours at the bench, one pair of hands.
          </p>
        </div>
      </div>

      <div className="divider" />

      <p className="serif" style={{ fontSize: 15, color: 'var(--ink-2)' }}>
        {offer.story}
      </p>

      <p className="note" style={{ marginTop: 26 }}>
        {offer.makerName} · {offer.studioName}, Seoul. This proposal is a snapshot: the figures above are the ones the studio
        issued, and they do not change under you.
      </p>
    </div>
  )
}
