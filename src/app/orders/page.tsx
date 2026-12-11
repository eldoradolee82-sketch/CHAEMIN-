'use client'

import Link from 'next/link'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, Meter, Status, date, daysUntil, money, shortDate } from '@/components/ui'

export default function Orders() {
  const { data } = useStudio()

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">Orders · {data.orders.length} on the bench</div>
          <h1>What you owe the calendar</h1>
          <p className="lede">
            An approved quote becomes work. Somssi turns the piece&apos;s craft steps into a bench list and keeps the export
            paperwork beside them.
          </p>
        </div>
      </header>

      <div className="grid g2">
        {data.orders.map((o) => {
          const total = o.steps.reduce((s, x) => s + x.hours, 0)
          const done = o.steps.filter((s) => s.done).reduce((s, x) => s + x.hours, 0)
          const days = daysUntil(o.dueDate)
          const docs = o.docs.filter((d) => !d.done).length
          return (
            <Card key={o.id}>
              <CardHead
                title={<Link href={`/orders/${o.id}`}>{o.title}</Link>}
                hint={`${o.buyerOrg} · due ${date(o.dueDate)}`}
                right={<Status value={o.stage} />}
              />
              <div className="row between" style={{ marginBottom: 6 }}>
                <span className="mono small muted">
                  {o.steps.filter((s) => s.done).length}/{o.steps.length} steps · {done}/{total} h
                </span>
                <span className="small">{days !== null ? `${days} days` : '—'}</span>
              </div>
              <Meter value={total ? done / total : 0} tone={days !== null && days < 14 ? 'mid' : 'sage'} />
              <div className="divider" />
              <div className="row between">
                <span className="small muted">Deposit {money(o.depositKrw)}</span>
                <span className="small">
                  {docs > 0 ? <Badge tone="brass">{docs} documents open</Badge> : <Badge tone="sage">documents ready</Badge>}
                </span>
              </div>
              <div className="row" style={{ marginTop: 14 }}>
                <Link href={`/orders/${o.id}`} className="btn ghost small">
                  Open the bench list
                </Link>
                <Link href={`/inquiry/${o.inquiryId}`} className="btn quiet small">
                  The agreement
                </Link>
              </div>
            </Card>
          )
        })}
        {data.orders.length === 0 ? (
          <Card>
            <div className="empty">Nothing in production. Approve a quote and it appears here.</div>
          </Card>
        ) : null}
      </div>

      <Card style={{ marginTop: 18 }} className="stack">
        <CardHead title="How the stages work" hint="One pair of hands, so the list is sequential." />
        <div className="row small muted" style={{ gap: 18 }}>
          <span>Deposit →</span>
          <span>Making →</span>
          <span>Finishing →</span>
          <span>Crating →</span>
          <span>Shipped</span>
        </div>
        <p className="note">
          The stage moves on its own as steps are ticked: the last three steps (photograph, crate, customs) are the crating
          stage, and a fully ticked order is shipped.
        </p>
      </Card>
    </>
  )
}
