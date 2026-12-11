'use client'

import Link from 'next/link'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, money } from '@/components/ui'
import { laborHoursPerUnit, materialCostPerUnit } from '@/lib/pricing'

export default function Catalog() {
  const { data } = useStudio()

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">Catalog · {data.pieces.length} pieces</div>
          <h1>What the studio can make</h1>
          <p className="lede">
            Each piece carries its making recipe: the materials, where they came from, and the hours each stage takes. That
            recipe is what the quote is built on, so a new size or a new edition is priced in seconds.
          </p>
        </div>
      </header>

      <div className="grid g3">
        {data.pieces.map((p) => (
          <Card key={p.id} flush>
            <div className="piece-art">
              <span className="cap">{p.medium}</span>
            </div>
            <div style={{ padding: '16px 18px 18px' }}>
              <div className="row between" style={{ alignItems: 'baseline' }}>
                <h3>{p.name}</h3>
                <Badge tone="brass">edition {p.editionSize}</Badge>
              </div>
              <p className="small muted" style={{ marginTop: 4 }}>
                {p.dimensions} · {p.materials.length} materials · {Math.round(laborHoursPerUnit(p))} craft hours
              </p>
              <p className="small" style={{ marginTop: 10, color: 'var(--ink-2)' }}>
                {p.story}
              </p>
              <div className="divider" />
              <dl className="kv">
                <dt>Catalog band</dt>
                <dd className="mono">
                  {money(p.priceBandKrw[0])} – {money(p.priceBandKrw[1])}
                </dd>
                <dt>Materials</dt>
                <dd className="mono">{money(materialCostPerUnit(p))} / piece</dd>
                <dt>Published</dt>
                <dd>{p.published ? 'yes — public page live' : 'no'}</dd>
              </dl>
              <div className="row" style={{ marginTop: 14 }}>
                <Link href={`/p/${p.slug}`} className="btn ghost small">
                  Public page ↗
                </Link>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="stack" style={{ marginTop: 18 }}>
        <CardHead title="Why the recipe matters" hint="For the maker, and for the buyer." />
        <p className="small" style={{ color: 'var(--ink-2)', maxWidth: 780 }}>
          A craft studio prices by instinct and then discovers the loss after the crate is gone. Writing the recipe once
          means every later question — a larger size, a second piece, a rush date, a gallery that asks for thirty per cent —
          is arithmetic instead of anxiety. The same recipe, shown to a collector, is provenance: which shell, which mint,
          how many hours of whose hands.
        </p>
      </Card>
    </>
  )
}
