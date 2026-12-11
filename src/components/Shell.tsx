'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { useStudio } from '@/lib/store'
import type { ReactNode } from 'react'

const NAV = [
  { href: '/', label: 'Studio' },
  { href: '/inbox', label: 'Enquiries' },
  { href: '/orders', label: 'Orders' },
  { href: '/catalog', label: 'Catalog' },
  { href: '/settings', label: 'Rates & costs' },
]

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { data, mode, error, notice, clearError, clearNotice } = useStudio()

  // messages clear themselves; a toast that stays covers the work under it
  useEffect(() => {
    if (!error && !notice) return
    const t = setTimeout(() => {
      clearError()
      clearNotice()
    }, 7000)
    return () => clearTimeout(t)
  }, [error, notice, clearError, clearNotice])

  // the buyer-facing proposal and the public piece page carry no studio chrome
  const bare = pathname?.startsWith('/offer/') || pathname?.startsWith('/p/') || pathname === '/signin'
  if (bare) return <>{children}</>

  const open = data.inquiries.filter((i) => ['new', 'read'].includes(i.status)).length

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="wordmark">
          <span className="latin">Somssi</span>
          <span className="hangul">솜씨</span>
          <span className="tag">The studio manager for one pair of hands.</span>
        </Link>

        <nav className="nav">
          {NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
                <span>{item.label}</span>
                {item.href === '/inbox' && open > 0 ? <span className="count">{open}</span> : null}
              </Link>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          <span className={`mode-pill ${mode}`}>
            <span className="dot" />
            {mode === 'cloud' ? 'Amplify backend' : 'Demo studio'}
          </span>
          <p className="note" style={{ maxWidth: 170 }}>
            {mode === 'cloud'
              ? `${data.settings.studioName} · signed in`
              : 'Sample data stays in this browser. Connect the Amplify backend to make it real.'}
          </p>
        </div>
      </aside>

      <main className="main">
        <nav className="mobile-bar">
          <Link href="/" className="mark">
            Somssi
          </Link>
          {NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
                {item.label}
              </Link>
            )
          })}
        </nav>
        {children}
      </main>

      {error ? (
        <button className="toast error" onClick={clearError}>
          {error} — dismiss
        </button>
      ) : notice ? (
        <button className="toast" onClick={clearNotice}>
          {notice} — dismiss
        </button>
      ) : null}
    </div>
  )
}
