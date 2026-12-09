import React, { useState } from 'react'
import { BrandMark } from './Art.jsx'

export default function Auth({ mode = 'signup', onMode, onDone, onHome, notice }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const signup = mode === 'signup'

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onDone({ mode, name: name.trim(), email: email.trim(), password })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="nav">
        <div className="nav-in">
          <button className="brand brand-btn" onClick={onHome}>
            <BrandMark />
            <span className="brand-text">
              <b>Travel Itinerary Planner</b>
              <span>Day plans that fit the budget</span>
            </span>
          </button>
        </div>
      </header>

      <main className="auth-wrap">
        <div className="auth-card">
          <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted auth-sub">
            {signup
              ? 'Your trips are saved to your account only. No email confirmation, no waiting.'
              : 'Sign in to open your saved trips.'}
          </p>

          {notice && <div className="auth-note">{notice}</div>}

          <div className="seg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={signup}
              className={signup ? 'on' : ''}
              onClick={() => onMode('signup')}
            >
              Sign up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!signup}
              className={!signup ? 'on' : ''}
              onClick={() => onMode('login')}
            >
              Log in
            </button>
          </div>

          <form onSubmit={submit} className="auth-form">
            {signup && (
              <label className="field">
                <span className="lbl">Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              </label>
            )}
            <label className="field">
              <span className="lbl">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>
            <label className="field">
              <span className="lbl">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={signup ? 'At least 8 characters' : 'Your password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
                minLength={signup ? 8 : 1}
              />
            </label>

            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}

            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? 'Please wait...' : signup ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="muted small auth-foot">
            {signup ? 'Already have an account?' : 'New here?'}{' '}
            <button className="link-inline" type="button" onClick={() => onMode(signup ? 'login' : 'signup')}>
              {signup ? 'Log in' : 'Create one'}
            </button>
          </p>
        </div>
      </main>
    </div>
  )
}
