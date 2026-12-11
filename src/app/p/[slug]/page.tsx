'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useStudio } from '@/lib/store'
import { getRepo } from '@/lib/repo'
import { money } from '@/components/ui'
import { laborHoursPerUnit } from '@/lib/pricing'
import type { CostPiece } from '@/lib/types'

export default function PublicPiece() {
  const params = useParams<{ slug: string }>()
  const { data } = useStudio()
  const [piece, setPiece] = useState<CostPiece | null | undefined>(undefined)
  const [email, setEmail] = useState('')

  useEffect(() => {
    const local = data.pieces.find((p) => p.slug === params?.slug && p.published)
    if (local) {
      setPiece(local)
      return
    }
    let cancelled = false
    getRepo()
      .loadPublicPiece(params?.slug ?? '')
      .then((p) => {
        if (!cancelled) setPiece(p)
      })
      .catch(() => {
        if (!cancelled) setPiece(null)
      })
    return () => {
      cancelled = true
    }
  }, [data.pieces, params?.slug])

  if (piece === undefined) return <p className="offer-page muted">Opening the work…</p>
  if (piece === null) {
    return (
      <div className="offer-page">
        <p className="muted">This work is not published, or the link is no longer live.</p>
        <Link href="/" className="btn ghost">
          Back to the studio
        </Link>
      </div>
    )
  }

  const hours = Math.round(laborHoursPerUnit(piece))

  return (
    <div className="offer-page">
      <div className="row between">
        <div>
          <span className="eyebrow">The work</span>
          <h1>{piece.name}</h1>
          <p className="note" style={{ marginTop: 6 }}>
            {data.settings.studioName} · {data.settings.makerName}, Seoul
          </p>
        </div>
        <span className="badge brass">edition of {piece.editionSize}</span>
      </div>

      <div className="piece-art" style={{ margin: '26px 0', aspectRatio: '16 / 9' }}>
        <span className="cap">{piece.medium}</span>
      </div>

      <div className="grid g2">
        <div>
          <p className="label">The piece</p>
          <p className="serif" style={{ fontSize: 16, lineHeight: 1.7 }}>
            {piece.story}
          </p>
          <dl className="kv" style={{ marginTop: 18 }}>
            <dt>Dimensions</dt>
            <dd>{piece.dimensions}</dd>
            <dt>Medium</dt>
            <dd>{piece.medium}</dd>
            <dt>Edition</dt>
            <dd>{piece.editionSize} numbered pieces, signed, with a certificate</dd>
            <dt>Craft hours</dt>
            <dd>about {hours} hours at the bench, one pair of hands</dd>
          </dl>
        </div>
        <div>
          <p className="label">Provenance</p>
          <table className="ledger">
            <tbody>
              {piece.materials.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td className="small muted">{m.origin}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="divider" />
          <p className="label">From the studio</p>
          <p className="mono" style={{ fontSize: 20 }}>
            {money(piece.priceBandKrw[0])} – {money(piece.priceBandKrw[1])}
          </p>
          <p className="note">
            Final price depends on size, timing and shipping. The studio answers with a written quotation, not a checkout.
          </p>
          <div style={{ marginTop: 14 }}>
            <label className="field">
              <span className="lbl">Your email</span>
              <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <a
              className="btn wide"
              style={{ marginTop: 10 }}
              href={`mailto:${data.settings.makerName.toLowerCase().replace(/\s+/g, '.')}@example.com?subject=${encodeURIComponent(`Enquiry — ${piece.name}`)}&body=${encodeURIComponent(`I would like to ask about ${piece.name} (${piece.dimensions}).`)}`}
            >
              Ask about this work
            </a>
            <p className="note" style={{ marginTop: 8 }}>
              The prototype opens your mail app. In production the studio&apos;s address is set per studio.
            </p>
          </div>
        </div>
      </div>

      <p className="note" style={{ marginTop: 40 }}>
        {data.settings.studioName} · every piece leaves with a certificate of provenance and the hours it took.
      </p>
    </div>
  )
}
