'use client'

import { useEffect, useState } from 'react'
import { useStudio } from '@/lib/store'
import { Card, CardHead, money, pct } from '@/components/ui'
import type { Settings } from '@/lib/types'

export default function Rates() {
  const { data, updateSettings, resetStudio, mode } = useStudio()
  const [draft, setDraft] = useState<Settings>(data.settings)

  useEffect(() => setDraft(data.settings), [data.settings])

  const num = (key: keyof Settings, label: string, hint: string, step = 1, asPct = false) => (
    <label className="field">
      <span className="lbl">{label}</span>
      <input
        className="num-input"
        type="number"
        step={asPct ? 1 : step}
        value={asPct ? Math.round(Number(draft[key]) * 1000) / 10 : Number(draft[key])}
        onChange={(e) => {
          const v = Number(e.target.value)
          setDraft({ ...draft, [key]: asPct ? v / 100 : v } as Settings)
        }}
        onBlur={() => updateSettings({ [key]: draft[key] } as Partial<Settings>)}
      />
      <span className="note">{hint}</span>
    </label>
  )

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">Rates &amp; costs · the ledger behind every quote</div>
          <h1>The cost model</h1>
          <p className="lede">
            Change a number here and every future quote is built on it. Issued quotes keep the snapshot they were approved
            with — the ledger never rewrites history.
          </p>
        </div>
      </header>

      <div className="split">
        <div className="stack">
          <Card>
            <CardHead title="Your time" hint="The rate you pay yourself, before margin." />
            <div className="grid g2">
              {num('hourlyRateKrw', 'Bench rate (₩ / hour)', 'What one hour of your hands costs the studio.', 1000)}
              {num('focusHoursPerDay', 'Focused hours a day', 'Honest, not aspirational. 5 is a good day with email.', 1)}
            </div>
          </Card>

          <Card>
            <CardHead title="Costs around the work" hint="The parts buyers never see." />
            <div className="grid g2">
              {num('overheadPct', 'Overhead (%)', 'Rent, tools, power — as a share of materials + labour.', 0.5, true)}
              {num('contingencyPct', 'Contingency (%)', 'Breakage, remakes, freight surprises.', 0.5, true)}
              {num('commissionPct', 'Gallery / agent cut (%)', 'Taken from the price, not added to it.', 0.5, true)}
              {num('vatPct', 'VAT (%)', 'Shown to the buyer separately.', 0.5, true)}
            </div>
          </Card>

          <Card>
            <CardHead title="Margin" hint="The difference between a living and a hobby." />
            <div className="grid g2">
              {num('targetMarginPct', 'Target margin (%)', 'What a quote aims for.', 0.5, true)}
              {num('minMarginPct', 'Floor margin (%)', 'Below this Somssi refuses to issue the quote.', 0.5, true)}
            </div>
            <div className="divider" />
            <p className="small muted">
              At {pct(draft.targetMarginPct)} target and {pct(draft.minMarginPct)} floor, a piece that costs{' '}
              {money(1_000_000)} is quoted around {money(1_000_000 / (1 - draft.targetMarginPct))} and can never go below{' '}
              {money(1_000_000 * (1 + draft.minMarginPct))}.
            </p>
          </Card>

          <Card>
            <CardHead title="Terms" hint="What the letter promises." />
            <div className="grid g2">
              {num('depositPct', 'Deposit (%)', 'Due before the bench time is booked.', 0.5, true)}
              {num('benchTimeHoldDays', 'Hold the bench (days)', 'How long a quote reserves your calendar.', 1)}
              {num('usdKrw', 'USD → KRW', 'Used when a letter is written in dollars.', 10)}
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <CardHead title="What this app will not do" hint="The line the design keeps." />
            <ul className="small" style={{ paddingLeft: 18, color: 'var(--ink-2)', lineHeight: 1.8 }}>
              <li>It will not let a language model write a price. Numbers come from the ledger; the model writes the letter.</li>
              <li>It will not send anything to a buyer. Approving issues the quote to you and freezes a page you can share.</li>
              <li>It will not issue a quote under your floor, even if you ask it to.</li>
              <li>It will not show one studio&apos;s book to another: every row is scoped to its owner by row level security.</li>
            </ul>
          </Card>

          <Card>
            <CardHead title="Where the data lives" hint="Two modes, one interface." />
            <dl className="kv">
              <dt>Mode</dt>
              <dd>{mode === 'cloud' ? 'Amplify Gen 3 backend' : 'Demo — this browser'}</dd>
              <dt>Studio</dt>
              <dd>{data.settings.studioName}</dd>
              <dt>Tables</dt>
              <dd className="mono small">studios · pieces · inquiries · quotes · orders · shares</dd>
            </dl>
            <div className="divider" />
            <button className="btn ghost small" onClick={resetStudio}>
              Restore the sample studio
            </button>
            <p className="note" style={{ marginTop: 8 }}>
              Restoring replaces this browser&apos;s sample data. It never touches a deployed backend.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
