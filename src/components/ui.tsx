'use client'

import type { ReactNode } from 'react'

export function Stat({ label, value, sub, small }: { label: string; value: ReactNode; sub?: ReactNode; small?: boolean }) {
  return (
    <div className="stat">
      <span className="label">{label}</span>
      <span className={`value ${small ? 'sm' : ''}`}>{value}</span>
      {sub ? <span className="sub">{sub}</span> : null}
    </div>
  )
}

export function Badge({ tone, children }: { tone?: 'brass' | 'sage' | 'alert' | 'blue' | 'plain'; children: ReactNode }) {
  return <span className={`badge ${tone ?? ''}`}>{children}</span>
}

export function Card({ children, className, flush, style }: { children: ReactNode; className?: string; flush?: boolean; style?: React.CSSProperties }) {
  return <section className={`card ${flush ? 'flush' : ''} ${className ?? ''}`} style={style}>{children}</section>
}

export function CardHead({ title, hint, right }: { title: ReactNode; hint?: ReactNode; right?: ReactNode }) {
  return (
    <div className="card-head">
      <div>
        <h3>{title}</h3>
        {hint ? <div className="hint">{hint}</div> : null}
      </div>
      {right}
    </div>
  )
}

export function Meter({ value, tone = 'sage' }: { value: number; tone?: 'sage' | 'mid' | 'low' }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  return (
    <div className="meter" title={`${pct}%`}>
      <span className={tone === 'sage' ? '' : tone} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[]
  active: T
  onChange: (id: T) => void
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === active}
          className={t.id === active ? 'active' : ''}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {typeof t.count === 'number' && t.count > 0 ? <span className="muted"> {t.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

const STATUS_TONE: Record<string, 'brass' | 'sage' | 'alert' | 'blue' | 'plain'> = {
  new: 'brass',
  read: 'blue',
  quoted: 'plain',
  approved: 'sage',
  won: 'sage',
  lost: 'alert',
  draft: 'plain',
  sent: 'blue',
  accepted: 'sage',
  declined: 'alert',
  deposit: 'brass',
  making: 'blue',
  finishing: 'blue',
  crating: 'plain',
  shipped: 'sage',
}

export function Status({ value }: { value: string }) {
  return <Badge tone={STATUS_TONE[value] ?? 'plain'}>{value}</Badge>
}

export function money(value: number): string {
  return `₩${Math.round(value).toLocaleString('en-US')}`
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`
}

export function date(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function shortDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function daysUntil(iso?: string): number | null {
  if (!iso) return null
  const target = Date.parse(iso)
  if (Number.isNaN(target)) return null
  return Math.ceil((target - Date.now()) / 86_400_000)
}
