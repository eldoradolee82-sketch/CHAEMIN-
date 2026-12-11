'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, Meter, Status, date, daysUntil, money, shortDate } from '@/components/ui'

export default function OrderPage() {
  const params = useParams<{ id: string }>()
  const { data, toggleOrderStep, toggleOrderDoc } = useStudio()
  const order = data.orders.find((o) => o.id === params?.id)

  if (!order) return <p className="muted">That order is not on the bench.</p>

  const quote = data.quotes.find((q) => q.id === order.quoteId)
  const inquiry = data.inquiries.find((i) => i.id === order.inquiryId)
  const total = order.steps.reduce((s, x) => s + x.hours, 0)
  const done = order.steps.filter((s) => s.done).reduce((s, x) => s + x.hours, 0)
  const days = daysUntil(order.dueDate)

  return (
    <>
      <header className="page-head">
        <div>
          <Link href="/orders" className="note">
            ← All orders
          </Link>
          <div className="eyebrow" style={{ marginTop: 10 }}>
            {order.buyerOrg} · due {date(order.dueDate)} {days !== null ? `· ${days} days` : ''}
          </div>
          <h1>{order.title}</h1>
          <p className="lede">
            Deposit {money(order.depositKrw)}
            {quote ? ` · agreed at ${money(quote.priceKrw)} (v${quote.version})` : ''}
            {inquiry?.brief?.destination ? ` · to ${inquiry.brief.destination}` : ''}
          </p>
        </div>
        <div className="row">
          <Status value={order.stage} />
          {inquiry ? <Link href={`/inquiry/${inquiry.id}`} className="btn ghost small">The quote</Link> : null}
        </div>
      </header>

      <div className="split">
        <div className="stack">
          <Card>
            <CardHead title="Bench list" hint="Hours are from the piece's making recipe, multiplied by the order quantity." />
            <div className="row between" style={{ marginBottom: 8 }}>
              <span className="mono small muted">
                {done} / {total} hours
              </span>
              <span className="mono small muted">{total ? Math.round((done / total) * 100) : 0}%</span>
            </div>
            <Meter value={total ? done / total : 0} />
            <div style={{ marginTop: 12 }}>
              {order.steps.map((s) => (
                <label className={`step ${s.done ? 'done' : ''}`} key={s.id} style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={s.done} onChange={() => toggleOrderStep(order.id, s.id)} />
                  <span className="t" style={{ flex: 1 }}>
                    {s.name}
                  </span>
                  <span className="mono small muted">{s.hours} h</span>
                  <span className="mono small muted" style={{ minWidth: 76, textAlign: 'right' }}>
                    {s.doneAt ? shortDate(s.doneAt) : '—'}
                  </span>
                </label>
              ))}
            </div>
          </Card>

          <Card>
            <CardHead title="Documents" hint="The paper that has to travel with the crate." />
            {order.docs.map((d) => (
              <label className={`step ${d.done ? 'done' : ''}`} key={d.id} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={d.done} onChange={() => toggleOrderDoc(order.id, d.id)} />
                <span className="t" style={{ flex: 1 }}>
                  {d.name}
                </span>
                <span className="small muted">{d.done ? 'ready' : 'open'}</span>
              </label>
            ))}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <CardHead title="The agreement" hint="What the buyer was promised, in their language." />
            {quote ? (
              <>
                <dl className="kv">
                  <dt>Price</dt>
                  <dd className="mono">{money(quote.priceKrw)}</dd>
                  <dt>VAT</dt>
                  <dd className="mono">{money(quote.priceKrw * data.settings.vatPct)}</dd>
                  <dt>Deposit</dt>
                  <dd className="mono">{money(order.depositKrw)}</dd>
                  <dt>Balance</dt>
                  <dd className="mono">{money(quote.priceKrw - order.depositKrw)}</dd>
                  <dt>Written in</dt>
                  <dd>{quote.language.toUpperCase()}</dd>
                </dl>
                <div className="divider" />
                <p className="serif small" style={{ whiteSpace: 'pre-wrap', color: 'var(--ink-2)' }}>
                  {quote.letter.slice(0, 520)}
                  {quote.letter.length > 520 ? '…' : ''}
                </p>
                <Link href={`/offer/${quote.id}`} className="btn quiet small">
                  Open the buyer page ↗
                </Link>
              </>
            ) : (
              <div className="empty">The quote for this order is missing.</div>
            )}
          </Card>

          <Card>
            <CardHead title="Shipping" hint="Recorded here so the crate is not held at customs." />
            <dl className="kv">
              <dt>Destination</dt>
              <dd>{inquiry?.brief?.destination ?? '—'}</dd>
              <dt>Buyer</dt>
              <dd>{inquiry?.buyerName ?? '—'}</dd>
              <dt>Contact</dt>
              <dd>{inquiry?.buyerEmail ?? '—'}</dd>
              <dt>Edition</dt>
              <dd>{quote ? `${quote.quantity} of ${data.pieces.find((p) => p.id === inquiry?.pieceId)?.editionSize ?? '—'}` : '—'}</dd>
            </dl>
            <p className="note" style={{ marginTop: 10 }}>
              Somssi does not book freight or send the documents anywhere. It keeps the list honest.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
