'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useStudio } from '@/lib/store'

export default function SignIn() {
  const { mode, signIn, signUp } = useStudio()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const err = creating ? await signUp(email, password, name || email.split('@')[0]) : await signIn(email, password)
    setBusy(false)
    if (err) setError(err)
    else window.location.href = '/'
  }

  return (
    <div className="offer-page" style={{ maxWidth: 460 }}>
      <div className="wordmark" style={{ padding: 0 }}>
        <span className="latin">Somssi</span>
        <span className="hangul">솜씨</span>
      </div>

      <h1 style={{ marginTop: 22 }}>{creating ? 'Open a studio' : 'Sign in'}</h1>

      {mode === 'demo' ? (
        <>
          <p className="lede" style={{ marginTop: 10 }}>
            This build is running as a demo studio: the sample book lives in your browser and no account is needed.
          </p>
          <Link href="/" className="btn" style={{ marginTop: 20 }}>
            Open the demo studio
          </Link>
          <p className="note" style={{ marginTop: 16 }}>
            A deployed studio signs in through the Amplify Gen 3 backend (email and password, set in{' '}
            <span className="mono">amplify.jsonc</span>). This page becomes live as soon as the backend values are present at
            build time.
          </p>
        </>
      ) : (
        <form onSubmit={submit} className="stack" style={{ marginTop: 18 }}>
          {creating ? (
            <label className="field">
              <span className="lbl">Your name</span>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Anna Cho" />
            </label>
          ) : null}
          <label className="field">
            <span className="lbl">Email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span className="lbl">Password</span>
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error ? <p className="small alert-text">{error}</p> : null}
          <button className="btn wide" disabled={busy}>
            {busy ? 'One moment…' : creating ? 'Create the studio' : 'Sign in'}
          </button>
          <button type="button" className="btn quiet" onClick={() => setCreating((v) => !v)}>
            {creating ? 'I already have a studio' : 'Open a new studio'}
          </button>
        </form>
      )}
    </div>
  )
}
