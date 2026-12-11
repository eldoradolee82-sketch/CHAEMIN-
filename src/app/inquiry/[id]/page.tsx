'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useStudio } from '@/lib/store'
import { Badge, Card, CardHead, Meter, Stat, Status, Tabs, date, money, pct, shortDate } from '@/components/ui'
import type { Brief, Quote } from '@/lib/types'
import { BUYER_LANGUAGES } from '@/lib/extract'

type Tab = 'ledger' | 'letter' | 'history'

export default function InquiryPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id
  const { data, status, readInquiry, buildQuote, busy, pieceById } = useStudio()
  const [tab, setTab] = useState<Tab>('ledger')

  const inquiry = data.inquiries.find((i) => i.id === id)
  const quote = data.quotes.filter((q) => q.inquiryId === id).sort((a, b) => b.version - a.version)[0]
  const piece = pieceById(inquiry?.pieceId)
  const order = quote ? data.orders.find((o) => o.quoteId === quote.id) : undefined

  if (status === 'loading') return <p className="muted">Opening the enquiry…</p>
  if (!inquiry) return <p className="muted">That enquiry is not in this studio.</p>

  return (
    <>
      <header className="page-head">
        <div>
          <Link href="/inbox" className="note">
            ← All enquiries
          </Link>
          <div className="eyebrow" style={{ marginTop: 10 }}>
            {inquiry.channel} · received {date(inquiry.receivedAt)} · {inquiry.buyerEmail}
          </div>
          <h1>{inquiry.buyerOrg}</h1>
          <p className="lede">
            {inquiry.buyerName}
            {inquiry.brief ? ` · written in ${inquiry.brief.language.toUpperCase()}` : ''}
            {inquiry.brief?.destination ? ` · for ${inquiry.brief.destination}` : ''}
          </p>
        </div>
        <div className="row">
          <Status value={inquiry.status} />
          {quote ? <Badge tone="brass">quote v{quote.version}</Badge> : null}
        </div>
      </header>

      <div className="split">
        <div className="stack">
          <Card>
            <CardHead title="The message" hint="As it arrived. Never edited." right={<Badge tone="plain">{inquiry.rawText.length} chars</Badge>} />
            <div className="serif" style={{ whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.7, color: 'var(--ink-2)' }}>
              {inquiry.rawText}
            </div>
            <div className="divider" />
            <div className="row">
              <button className="btn ghost" onClick={() => readInquiry(inquiry.id, true)} disabled={busy === 'reading'}>
                {busy === 'reading' ? 'Reading…' : inquiry.brief ? 'Read again with Bedrock' : 'Read with Bedrock'}
              </button>
              <button className="btn quiet" onClick={() => readInquiry(inquiry.id, false)} disabled={busy === 'reading'}>
                Read offline
              </button>
              {inquiry.brief ? (
                <span className="note">
                  source: {inquiry.brief.extractedBy === 'bedrock' ? 'Bedrock' : 'offline parser'} · confidence{' '}
                  {pct(inquiry.brief.confidence)}
                </span>
              ) : null}
            </div>
          </Card>

          {inquiry.brief ? (
            <BriefEditor inquiryId={inquiry.id} brief={inquiry.brief} pieceName={piece?.name} />
          ) : (
            <Card>
              <div className="empty">Read the message to pull out the piece, the date, the budget and the language.</div>
            </Card>
          )}
        </div>

        <div className="stack">
          {!quote ? (
            <Card>
              <CardHead title="Price it from the ledger" hint="A quote is built from your costs, not from the budget in the message." />
              <p className="small muted" style={{ marginBottom: 14 }}>
                Somssi takes the brief, the piece&apos;s materials and craft hours, and your bench rate, then proposes a
                price — with a floor that will not let the studio work for less than it costs.
              </p>
              <button className="btn" onClick={() => buildQuote(inquiry.id)} disabled={!inquiry.brief || !piece}>
                Build the quote
              </button>
              {!piece ? <p className="note" style={{ marginTop: 10 }}>No catalog piece is matched to this enquiry yet — pick one in the brief.</p> : null}

              <div className="divider" />
              <p className="label">What the ledger will show</p>
              <ul className="small" style={{ paddingLeft: 18, color: 'var(--ink-2)', lineHeight: 1.8, marginTop: 8 }}>
                <li>
                  <strong>Cost</strong> — materials with waste, craft hours at your bench rate, overhead, freight,
                  contingency.
                </li>
                <li>
                  <strong>Floor</strong> — the lowest price your own numbers allow. Under it, this button refuses.
                </li>
                <li>
                  <strong>Your hour</strong> — what the order actually pays you once the gallery has taken its cut.
                </li>
              </ul>
              <p className="note" style={{ marginTop: 10 }}>
                The budget in the message is shown for context only. It never sets the price.
              </p>
            </Card>
          ) : (
            <QuoteWorkspace quote={quote} inquiryId={inquiry.id} tab={tab} setTab={setTab} orderId={order?.id} />
          )}
        </div>
      </div>
    </>
  )
}

function BriefEditor({ inquiryId, brief, pieceName }: { inquiryId: string; brief: Brief; pieceName?: string }) {
  const { data, updateBrief, setInquiryPiece } = useStudio()
  const [draft, setDraft] = useState(brief)
  const inquiry = data.inquiries.find((i) => i.id === inquiryId)

  useEffect(() => setDraft(brief), [brief])

  const commit = (patch: Partial<Brief>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    void updateBrief(inquiryId, patch)
  }

  return (
    <Card>
      <CardHead
        title="What Somssi read"
        hint="Correct anything here before you price it. The letter uses these fields."
        right={<Badge tone={brief.extractedBy === 'bedrock' ? 'blue' : 'plain'}>{brief.extractedBy === 'bedrock' ? 'Bedrock' : 'offline'}</Badge>}
      />
      <div className="grid g2">
        <label className="field">
          <span className="lbl">Piece</span>
          <select
            value={inquiry?.pieceId ?? ''}
            onChange={(e) => {
              if (e.target.value) void setInquiryPiece(inquiryId, e.target.value)
            }}
          >
            {!inquiry?.pieceId ? <option value="">{pieceName ?? brief.pieceGuess}</option> : null}
            {data.pieces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.dimensions}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="lbl">Language</span>
          <select value={draft.language} onChange={(e) => commit({ language: e.target.value as Brief['language'] })}>
            {BUYER_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label} · {l.native}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="lbl">Quantity</span>
          <input
            className="num-input"
            type="number"
            min={1}
            value={draft.quantity}
            onChange={(e) => setDraft({ ...draft, quantity: Number(e.target.value) })}
            onBlur={() => commit({ quantity: Math.max(1, draft.quantity) })}
          />
        </div>
        <div className="field">
          <span className="lbl">Wanted by</span>
          <input type="text" value={draft.deadline ?? ''} placeholder="2027-03-20" onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} onBlur={() => commit({ deadline: draft.deadline || undefined })} />
        </div>
        <div className="field">
          <span className="lbl">Budget in the message</span>
          <input
            className="num-input"
            type="number"
            value={draft.budgetKrw ?? ''}
            onChange={(e) => setDraft({ ...draft, budgetKrw: e.target.value ? Number(e.target.value) : undefined })}
            onBlur={() => commit({ budgetKrw: draft.budgetKrw })}
          />
        </div>
        <div className="field">
          <span className="lbl">Destination</span>
          <input type="text" value={draft.destination ?? ''} onChange={(e) => setDraft({ ...draft, destination: e.target.value })} onBlur={() => commit({ destination: draft.destination || undefined })} />
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="row between" style={{ marginBottom: 6 }}>
          <span className="label">Reading confidence</span>
          <span className="mono small muted">{pct(brief.confidence)}</span>
        </div>
        <Meter value={brief.confidence} tone={brief.confidence >= 0.7 ? 'sage' : brief.confidence >= 0.5 ? 'mid' : 'low'} />
        <p className="note" style={{ marginTop: 10 }}>
          {brief.askSummary}
          {brief.budgetNote ? ` · ${brief.budgetNote}` : ''}
        </p>
      </div>

      <div className="divider" />
      <div className="row">
        <span className="note">Editing a field never changes the raw message.</span>
      </div>
    </Card>
  )
}

function QuoteWorkspace({
  quote,
  inquiryId,
  tab,
  setTab,
  orderId,
}: {
  quote: Quote
  inquiryId: string
  tab: Tab
  setTab: (t: Tab) => void
  orderId?: string
}) {
  const { data, reviseQuote, writeLetter, setLetter, approveQuote, busy, pieceById } = useStudio()
  const inquiry = data.inquiries.find((i) => i.id === inquiryId)
  const piece = pieceById(inquiry?.pieceId)
  const [price, setPrice] = useState(String(quote.priceKrw))
  const [letter, setLetterText] = useState(quote.letter)
  const [lang, setLang] = useState(quote.language)

  useEffect(() => setPrice(String(quote.priceKrw)), [quote.priceKrw])
  useEffect(() => setLetterText(quote.letter), [quote.letter])
  useEffect(() => setLang(quote.language), [quote.language])

  const blocked = quote.checks.some((c) => c.level === 'block')
  const belowRate = quote.effectiveHourlyKrw < data.settings.hourlyRateKrw
  const approved = ['approved', 'sent', 'accepted'].includes(quote.status)

  return (
    <>
      <Card>
        <CardHead
          title={`Quote v${quote.version}`}
          hint={`${piece?.name ?? 'Piece'}${quote.quantity > 1 ? ` × ${quote.quantity}` : ''} · ${piece?.dimensions ?? ''} · written in ${quote.language.toUpperCase()}`}
          right={<Status value={quote.status} />}
        />
        <div className="grid g4">
          <Stat label="Your price" value={money(quote.priceKrw)} small sub="VAT excluded" />
          <Stat label="Floor" value={money(quote.floorKrw)} small sub={`${pct(data.settings.minMarginPct)} margin`} />
          <Stat label="Cost" value={money(quote.costKrw)} small sub={`${Math.round(quote.laborHours)} craft hours`} />
          <Stat label="Your hour" value={money(quote.effectiveHourlyKrw)} small sub={belowRate ? `below ${money(data.settings.hourlyRateKrw)}` : 'above your bench rate'} />
        </div>
        <div style={{ marginTop: 16 }}>
          <div className="row between" style={{ marginBottom: 6 }}>
            <span className="label">Margin</span>
            <span className={`mono small ${blocked ? 'alert-text' : 'muted'}`}>{pct(quote.marginPct)}</span>
          </div>
          <Meter value={Math.max(0, quote.marginPct)} tone={blocked ? 'low' : quote.marginPct < data.settings.targetMarginPct ? 'mid' : 'sage'} />
        </div>
      </Card>

      <Card>
        <Tabs
          tabs={[
            { id: 'ledger', label: 'Ledger' },
            { id: 'letter', label: 'Letter' },
            { id: 'history', label: 'History', count: quote.history.length },
          ]}
          active={tab}
          onChange={(t) => setTab(t as Tab)}
        />

        {tab === 'ledger' ? (
          <>
            <table className="ledger">
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Why this number</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {quote.lines.map((line) => (
                  <tr key={line.kind}>
                    <td>{line.label}</td>
                    <td className="small muted">{line.detail}</td>
                    <td className="num">{money(line.amountKrw)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Price to the buyer</td>
                  <td className="num">{money(quote.priceKrw)}</td>
                </tr>
                <tr>
                  <td colSpan={2} className="muted">
                    VAT ({pct(data.settings.vatPct)}) · total with VAT
                  </td>
                  <td className="num muted">
                    {money(quote.priceKrw * data.settings.vatPct)} · {money(quote.priceKrw * (1 + data.settings.vatPct))}
                  </td>
                </tr>
              </tfoot>
            </table>

            <div className="divider" />

            <div className="grid g2">
              <label className="field">
                <span className="lbl">Your price (₩)</span>
                <input
                  className="num-input"
                  type="number"
                  step={10000}
                  value={price}
                  disabled={approved}
                  onChange={(e) => setPrice(e.target.value)}
                  onBlur={() => {
                    const n = Number(price)
                    if (Number.isFinite(n) && n > 0 && n !== quote.priceKrw) void reviseQuote(quote.id, { priceKrw: n })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                  }}
                />
              </label>
              <label className="field">
                <span className="lbl">Pieces in this order</span>
                <input
                  className="num-input"
                  type="number"
                  min={1}
                  value={quote.quantity}
                  disabled={approved}
                  onChange={(e) => reviseQuote(quote.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                />
              </label>
            </div>

            <div className="grid g2" style={{ marginTop: 12 }}>
              <div className="field">
                <span className="lbl">Timing</span>
                <div className="chips">
                  {[
                    { v: 1, l: 'Standard' },
                    { v: 1.15, l: 'Three-week rush' },
                    { v: 1.35, l: 'Under ten days' },
                  ].map((o) => (
                    <button
                      key={o.v}
                      className={`chip ${quote.urgency === o.v ? 'active' : ''}`}
                      disabled={approved}
                      onClick={() => reviseQuote(quote.id, { urgency: o.v })}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="lbl">Size against the catalogued work</span>
                <select value={quote.sizeFactor} disabled={approved} onChange={(e) => reviseQuote(quote.id, { sizeFactor: Number(e.target.value) })}>
                  <option value={0.8}>Smaller · 0.8×</option>
                  <option value={1}>As catalogued · 1×</option>
                  <option value={1.25}>Larger · 1.25×</option>
                  <option value={1.5}>Monumental · 1.5×</option>
                </select>
              </div>
            </div>

            <div className="stack" style={{ marginTop: 16 }}>
              {quote.checks.map((c) => (
                <div key={c.id} className={`check ${c.level}`}>
                  <div>
                    <div className="t">{c.title}</div>
                    <div className="d">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="divider" />

            {orderId ? (
              <div className="row between">
                <span className="small">Approved — the order is on the bench.</span>
                <Link href={`/orders/${orderId}`} className="btn ghost small">
                  Open the order
                </Link>
              </div>
            ) : (
              <div className="row between">
                <span className="note" style={{ maxWidth: 360 }}>
                  Approving issues the quote to you, not to the buyer: it opens the order and the deposit invoice. The letter
                  is yours to send.
                </span>
                <button className="btn" disabled={blocked || approved} onClick={() => approveQuote(quote.id)}>
                  {approved ? 'Approved' : 'Approve & issue'}
                </button>
              </div>
            )}
          </>
        ) : null}

        {tab === 'letter' ? (
          <>
            <div className="row between" style={{ marginBottom: 12 }}>
              <div className="chips">
                {BUYER_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    className={`chip ${lang === l.code ? 'active' : ''}`}
                    onClick={() => {
                      setLang(l.code)
                      void writeLetter(quote.id, l.code, false)
                    }}
                  >
                    {l.native}
                  </button>
                ))}
              </div>
              <div className="row">
                <button className="btn ghost small" onClick={() => writeLetter(quote.id, lang, true)} disabled={busy === 'writing'}>
                  {busy === 'writing' ? 'Writing…' : 'Rewrite with Bedrock'}
                </button>
                <Link href={`/offer/${quote.id}`} className="btn quiet small">
                  Buyer page ↗
                </Link>
              </div>
            </div>

            {quote.letterStale ? (
              <div className="check block" style={{ marginBottom: 12 }}>
                <div>
                  <div className="t">This letter still carries an older price</div>
                  <div className="d">You edited the letter, then the quote moved. Regenerate it before it goes out.</div>
                </div>
              </div>
            ) : null}

            <textarea
              rows={16}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              value={letter}
              onChange={(e) => setLetterText(e.target.value)}
              onBlur={() => {
                if (letter !== quote.letter) void setLetter(quote.id, letter)
              }}
              style={{ fontFamily: 'var(--serif)', fontSize: 14.5, lineHeight: 1.7 }}
            />

            <div className="row between" style={{ marginTop: 10 }}>
              <span className="note">
                {quote.letterEdited ? 'Edited by you. ' : 'Written from the quote. '}
                Every figure comes from the ledger; the model may change the voice, not the numbers.
              </span>
              <span className="note mono">{letter.split(/\s+/).filter(Boolean).length} words</span>
            </div>
          </>
        ) : null}

        {tab === 'history' ? (
          <div className="stack">
            {[...quote.history].reverse().map((h, idx) => (
              <div key={idx} className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
                <span className="mono small muted" style={{ minWidth: 120 }}>
                  {shortDate(h.at)} {new Date(h.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="small">{h.note}</span>
              </div>
            ))}
            <p className="note">
              The history is the studio&apos;s evidence: what was proposed, what changed, and when the maker approved it.
            </p>
          </div>
        ) : null}
      </Card>
    </>
  )
}
