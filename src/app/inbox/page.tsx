'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, Status, date, money, shortDate } from '@/components/ui'
import type { Inquiry } from '@/lib/types'

const FILTERS = ['all', 'new', 'read', 'quoted', 'approved'] as const

export default function Inbox() {
  const { data, addInquiry } = useStudio()
  const router = useRouter()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ buyerName: '', buyerOrg: '', buyerEmail: '', rawText: '' })

  const rows = data.inquiries
    .filter((i) => filter === 'all' || i.status === filter)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))

  const submit = async () => {
    if (!form.rawText.trim()) return
    const id = await addInquiry({ ...form, channel: 'email' })
    setForm({ buyerName: '', buyerOrg: '', buyerEmail: '', rawText: '' })
    setAdding(false)
    if (id) router.push(`/inquiry/${id}`)
  }

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">Enquiries · {data.inquiries.length} in the book</div>
          <h1>The inbox</h1>
          <p className="lede">
            Every message a buyer sends, in whatever language it arrives. Somssi reads it, you check the reading, and the
            ledger does the pricing.
          </p>
        </div>
        <button className="btn" onClick={() => setAdding((v) => !v)}>
          {adding ? 'Close' : 'Paste an enquiry'}
        </button>
      </header>

      {adding ? (
        <Card className="stack" >
          <CardHead title="Paste a message" hint="An email, a WhatsApp thread, a DM. Somssi reads any of them." />
          <div className="grid g3">
            <label className="field">
              <span className="lbl">Buyer</span>
              <input type="text" value={form.buyerName} onChange={(e) => setForm({ ...form, buyerName: e.target.value })} placeholder="Hana Al-Mansoori" />
            </label>
            <label className="field">
              <span className="lbl">Gallery / company</span>
              <input type="text" value={form.buyerOrg} onChange={(e) => setForm({ ...form, buyerOrg: e.target.value })} placeholder="Noor Gallery, Dubai" />
            </label>
            <label className="field">
              <span className="lbl">Email</span>
              <input type="email" value={form.buyerEmail} onChange={(e) => setForm({ ...form, buyerEmail: e.target.value })} placeholder="hana@example.com" />
            </label>
          </div>
          <label className="field">
            <span className="lbl">The message</span>
            <textarea rows={7} value={form.rawText} onChange={(e) => setForm({ ...form, rawText: e.target.value })} placeholder="Dear JoAnna’s Miracle Space, …" />
          </label>
          <div className="row">
            <button className="btn" onClick={submit} disabled={!form.rawText.trim()}>
              Add and read it
            </button>
            <span className="note">The message is stored with the studio, not sent anywhere.</span>
          </div>
        </Card>
      ) : null}

      <div className="row" style={{ margin: '4px 0 14px' }}>
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f} className={`chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : f}
            </button>
          ))}
        </div>
      </div>

      <Card flush>
        <table className="ledger">
          <thead>
            <tr>
              <th>Buyer</th>
              <th>Where</th>
              <th>What was read</th>
              <th className="num">Budget in the message</th>
              <th>Wanted by</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => {
              const quote = data.quotes.find((q) => q.inquiryId === i.id)
              return (
                <tr key={i.id} className="clickable" onClick={() => router.push(`/inquiry/${i.id}`)}>
                  <td>
                    <div>{i.buyerName}</div>
                    <div className="muted small">{i.buyerOrg}</div>
                  </td>
                  <td className="small">
                    {i.channel} · {shortDate(i.receivedAt)}
                    <div className="muted">{i.receivedAt.slice(0, 4)}</div>
                  </td>
                  <td className="small">
                    {i.brief ? i.brief.askSummary : <span className="muted">not read yet</span>}
                    {i.brief ? (
                      <div className="muted" style={{ marginTop: 2 }}>
                        {i.brief.language.toUpperCase()} · read {i.brief.extractedBy === 'bedrock' ? 'by Bedrock' : 'offline'}
                        {quote ? ` · quoted v${quote.version}` : ''}
                      </div>
                    ) : null}
                  </td>
                  <td className="num">{i.brief?.budgetKrw ? money(i.brief.budgetKrw) : <span className="muted">—</span>}</td>
                  <td className="small">{i.brief?.deadline ? date(i.brief.deadline) : <span className="muted">—</span>}</td>
                  <td>
                    <Status value={i.status} />
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted small">
                  Nothing in this drawer.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>

      <p className="note" style={{ marginTop: 18 }}>
        Budgets are shown in Korean won for your ledger, not in the buyer’s currency. The letter always quotes in theirs.
      </p>
    </>
  )
}
