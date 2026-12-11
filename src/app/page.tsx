'use client'

import Link from 'next/link'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, Stat, Status, daysUntil, money, pct, shortDate } from '@/components/ui'

export default function Dashboard() {
  const { data, status, pieceById, latestQuote } = useStudio()
  const today = new Date()

  if (status === 'loading') {
    return <p className="muted">Opening the studio…</p>
  }

  const openEnquiries = data.inquiries.filter((i) => ['new', 'read'].includes(i.status))
  const draftQuotes = data.quotes.filter((q) => ['draft', 'sent'].includes(q.status))
  const booked = data.quotes.filter((q) => ['approved', 'accepted'].includes(q.status))
  const quotedValue = draftQuotes.reduce((s, q) => s + q.priceKrw, 0)
  const bookedValue = booked.reduce((s, q) => s + q.priceKrw, 0)
  const remainingHours = data.orders.reduce(
    (sum, o) => sum + o.steps.filter((s) => !s.done).reduce((h, s) => h + s.hours, 0),
    0,
  )
  const avgMargin =
    draftQuotes.length > 0 ? draftQuotes.reduce((s, q) => s + q.marginPct, 0) / draftQuotes.length : 0

  const blocked = data.quotes.filter((q) => q.status === 'draft' && q.checks.some((c) => c.level === 'block'))
  const staleLetters = data.quotes.filter((q) => q.letterStale)
  const nearOrders = data.orders
    .map((o) => ({ order: o, days: daysUntil(o.dueDate) }))
    .filter((x) => x.days !== null && x.days <= 45)
    .sort((a, b) => (a.days ?? 0) - (b.days ?? 0))

  const needs: { title: string; detail: string; href: string; tone: 'alert' | 'brass' | 'plain' }[] = []
  if (blocked.length) {
    needs.push({
      title: `${blocked.length} quote under your floor`,
      detail: 'Somssi will not let it leave the studio until the price clears the ledger.',
      href: `/inquiry/${blocked[0].inquiryId}`,
      tone: 'alert',
    })
  }
  if (staleLetters.length) {
    needs.push({
      title: 'A letter still carries an old price',
      detail: 'The quote moved after you edited the letter. Regenerate before it goes out.',
      href: `/inquiry/${staleLetters[0].inquiryId}`,
      tone: 'brass',
    })
  }
  for (const item of openEnquiries.slice(0, 2)) {
    needs.push({
      title: `${item.buyerOrg} is waiting`,
      detail: `${item.channel} · received ${shortDate(item.receivedAt)} · ${item.brief ? 'brief read' : 'not read yet'}`,
      href: `/inquiry/${item.id}`,
      tone: 'plain',
    })
  }
  for (const item of nearOrders.slice(0, 1)) {
    needs.push({
      title: `${item.order.title} leaves in ${item.days} days`,
      detail: `Deposit ${money(item.order.depositKrw)} · ${item.order.docs.filter((d) => !d.done).length} documents still open`,
      href: `/orders/${item.order.id}`,
      tone: 'plain',
    })
  }

  const columns: { key: string; label: string; items: { id: string; title: string; detail: string; href: string }[] }[] = [
    {
      key: 'new',
      label: 'New',
      items: data.inquiries
        .filter((i) => i.status === 'new')
        .map((i) => ({ id: i.id, title: i.buyerOrg, detail: `unread · ${shortDate(i.receivedAt)}`, href: `/inquiry/${i.id}` })),
    },
    {
      key: 'read',
      label: 'Read',
      items: data.inquiries
        .filter((i) => i.status === 'read')
        .map((i) => ({ id: i.id, title: i.buyerOrg, detail: i.brief?.askSummary ?? 'brief in progress', href: `/inquiry/${i.id}` })),
    },
    {
      key: 'quoted',
      label: 'Quoted',
      items: data.quotes
        .filter((q) => ['draft', 'sent'].includes(q.status))
        .map((q) => {
          const inq = data.inquiries.find((i) => i.id === q.inquiryId)
          return {
            id: q.id,
            title: inq?.buyerOrg ?? 'Enquiry',
            detail: `${money(q.priceKrw)} · v${q.version}`,
            href: `/inquiry/${q.inquiryId}`,
          }
        }),
    },
    {
      key: 'approved',
      label: 'Approved',
      items: data.quotes
        .filter((q) => ['approved', 'accepted'].includes(q.status))
        .map((q) => {
          const inq = data.inquiries.find((i) => i.id === q.inquiryId)
          return { id: q.id, title: inq?.buyerOrg ?? 'Enquiry', detail: money(q.priceKrw), href: `/inquiry/${q.inquiryId}` }
        }),
    },
    {
      key: 'orders',
      label: 'On the bench',
      items: data.orders.map((o) => ({
        id: o.id,
        title: o.title,
        detail: `${o.steps.filter((s) => s.done).length}/${o.steps.length} steps · ${shortDate(o.dueDate)}`,
        href: `/orders/${o.id}`,
      })),
    },
  ]

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">
            Studio · {today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
          <h1>Good morning, {data.settings.makerName.split(' ')[0]}.</h1>
          <p className="lede">
            {openEnquiries.length} enquir{openEnquiries.length === 1 ? 'y' : 'ies'} open, {draftQuotes.length} quote
            {draftQuotes.length === 1 ? '' : 's'} in the air, and {Math.round(remainingHours)} making hours still on the
            bench this quarter.
          </p>
        </div>
        <Badge tone="brass">{data.settings.studioName}</Badge>
      </header>

      <div className="grid g4" style={{ marginBottom: 22 }}>
        <Card>
          <Stat label="Open enquiries" value={openEnquiries.length} sub={`${data.inquiries.length} in the book`} />
        </Card>
        <Card>
          <Stat label="Quoted, not yet answered" value={money(quotedValue)} small sub={`${draftQuotes.length} live quotes`} />
        </Card>
        <Card>
          <Stat label="Booked" value={money(bookedValue)} small sub={`average margin ${pct(avgMargin)}`} />
        </Card>
        <Card>
          <Stat label="Hours on the bench" value={`${Math.round(remainingHours)} h`} sub={`${data.orders.length} orders in progress`} />
        </Card>
      </div>

      <div className="split" style={{ marginBottom: 22 }}>
        <Card flush>
          <div style={{ padding: '18px 22px 4px' }}>
            <CardHead title="Needs you today" hint="Everything Somssi will not decide for you." />
          </div>
          {needs.length === 0 ? (
            <div style={{ padding: '4px 22px 20px' }}>
              <div className="empty">Nothing is waiting. Read a new enquiry, or go and make something.</div>
            </div>
          ) : (
            needs.slice(0, 5).map((n) => (
              <Link key={n.title + n.href} href={n.href} className="item-link">
                <div style={{ paddingTop: 3 }}>
                  {n.tone === 'alert' ? <Badge tone="alert">blocked</Badge> : n.tone === 'brass' ? <Badge tone="brass">check</Badge> : <Badge>open</Badge>}
                </div>
                <div>
                  <div className="t">{n.title}</div>
                  <div className="d">{n.detail}</div>
                </div>
              </Link>
            ))
          )}
        </Card>

        <Card>
          <CardHead title="This quarter's ledger" hint="Prices the app has proposed from your cost model." />
          <table className="ledger">
            <thead>
              <tr>
                <th>Quote</th>
                <th>Buyer</th>
                <th className="num">Price</th>
                <th className="num">Margin</th>
                <th className="num">Your hour</th>
              </tr>
            </thead>
            <tbody>
              {[...data.quotes]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 5)
                .map((q) => {
                  const inquiry = data.inquiries.find((i) => i.id === q.inquiryId)
                  const low = q.effectiveHourlyKrw < data.settings.hourlyRateKrw
                  return (
                    <tr key={q.id} className="clickable">
                      <td>
                        <Link href={`/inquiry/${q.inquiryId}`}>
                          v{q.version} <span className="muted small">{pieceById(inquiry?.pieceId)?.name ?? '—'}</span>
                        </Link>
                      </td>
                      <td className="small">{inquiry?.buyerOrg ?? '—'}</td>
                      <td className="num">{money(q.priceKrw)}</td>
                      <td className="num">{pct(q.marginPct)}</td>
                      <td className={`num ${low ? 'alert-text' : ''}`}>{money(q.effectiveHourlyKrw)}</td>
                    </tr>
                  )
                })}
              {data.quotes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted small">
                    No quotes yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <p className="note" style={{ marginTop: 12 }}>
            “Your hour” is what the studio actually keeps per making hour after the gallery cut and direct costs — not the
            price divided by hours.
          </p>
        </Card>
      </div>

      <Card>
        <CardHead
          title="The pipeline"
          hint="A one-person studio can only carry so many. Every card is a real obligation."
          right={<Link href="/inbox" className="btn ghost small">Open the inbox</Link>}
        />
        <div className="pipeline">
          {columns.map((col) => (
            <div className="pipe-col" key={col.key}>
              <h4>
                <span>{col.label}</span>
                <span>{col.items.length}</span>
              </h4>
              {col.items.map((item) => (
                <Link className="pipe-card" href={item.href} key={item.id}>
                  <div className="t">{item.title}</div>
                  <div className="d">{item.detail}</div>
                </Link>
              ))}
              {col.items.length === 0 ? <div className="note" style={{ padding: '2px 2px 8px' }}>—</div> : null}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid g2" style={{ marginTop: 22 }}>
        <Card>
          <CardHead title="On the bench" hint="Remaining making hours, by order" />
          {data.orders.map((o) => {
            const total = o.steps.reduce((s, x) => s + x.hours, 0)
            const left = o.steps.filter((s) => !s.done).reduce((s, x) => s + x.hours, 0)
            return (
              <div key={o.id} style={{ marginBottom: 14 }}>
                <div className="row between" style={{ marginBottom: 5 }}>
                  <Link href={`/orders/${o.id}`} className="small">
                    {o.title}
                  </Link>
                  <span className="mono small muted">
                    {left} / {total} h
                  </span>
                </div>
                <div className="meter">
                  <span style={{ width: `${total ? ((total - left) / total) * 100 : 0}%` }} />
                </div>
              </div>
            )
          })}
          {data.orders.length === 0 ? <div className="empty">No orders in production.</div> : null}
        </Card>

        <Card>
          <CardHead title="Your cost model" hint="The numbers every quote is built on." right={<Link href="/settings" className="btn quiet small">Edit</Link>} />
          <dl className="kv">
            <dt>Bench rate</dt>
            <dd className="mono">{money(data.settings.hourlyRateKrw)} / hour</dd>
            <dt>Overhead</dt>
            <dd className="mono">{pct(data.settings.overheadPct)} of direct cost</dd>
            <dt>Target margin</dt>
            <dd className="mono">{pct(data.settings.targetMarginPct)}</dd>
            <dt>Floor</dt>
            <dd className="mono">{pct(data.settings.minMarginPct)} margin — the bottom</dd>
            <dt>Gallery cut</dt>
            <dd className="mono">{pct(data.settings.commissionPct)}</dd>
            <dt>Focus</dt>
            <dd className="mono">{data.settings.focusHoursPerDay} hours a day at the bench</dd>
          </dl>
        </Card>
      </div>

      <p className="note" style={{ marginTop: 26 }}>
        Sample studio: buyers, dates and costs are invented for the prototype. Nothing leaves this browser until you approve a quote.
      </p>
    </>
  )
}
