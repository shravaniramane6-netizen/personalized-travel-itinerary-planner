import React, { useCallback, useEffect, useState } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js'
import Landing from './components/Landing.jsx'
import Planner from './components/Planner.jsx'
import Auth from './components/Auth.jsx'
import ItineraryView from './components/ItineraryView.jsx'
import { BrandMark } from './components/Art.jsx'

const readRoute = () => {
  const params = new URLSearchParams(window.location.search)
  if (params.get('share')) return { view: 'share', token: params.get('share') }
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash === 'plan') return { view: 'planner', token: null }
  if (hash === 'login' || hash === 'signup') return { view: 'auth', token: null }
  return { view: 'landing', token: null }
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [seed, setSeed] = useState(null)
  const [health, setHealth] = useState(null)
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(Boolean(getToken()))
  const [authMode, setAuthMode] = useState(() =>
    window.location.hash.replace(/^#\/?/, '') === 'login' ? 'login' : 'signup',
  )
  const [trips, setTrips] = useState([])
  const [trip, setTrip] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refreshTrips = useCallback(async () => {
    try {
      setTrips(await api.listTrips())
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const signOut = useCallback(() => {
    setToken('')
    setUser(null)
    setTrips([])
    setTrip(null)
    setError('')
    window.location.hash = ''
    setRoute({ view: 'landing', token: null })
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken('')
      setUser(null)
      setTrips([])
      setTrip(null)
    })
  }, [])

  useEffect(() => {
    const onRouteChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', onRouteChange)
    api.health().then(setHealth).catch(() => {})
    if (route.view === 'share') {
      api.readShared(route.token).then(setTrip).catch((err) => setError(err.message))
    }
    return () => window.removeEventListener('hashchange', onRouteChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Restore the session from the stored token, once, on first load.
  useEffect(() => {
    if (!getToken()) {
      setChecking(false)
      return
    }
    api
      .me()
      .then((me) => setUser(me))
      .catch(() => {
        setToken('')
        setUser(null)
      })
      .finally(() => setChecking(false))
  }, [])

  useEffect(() => {
    if (user && route.view !== 'share') refreshTrips()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const openPlanner = (destination) => {
    setSeed(destination ? { destination, at: Date.now() } : null)
    window.location.hash = user ? '#/plan' : '#/login'
    setRoute({ view: user ? 'planner' : 'auth', token: null })
    window.scrollTo({ top: 0 })
  }

  const goHome = () => {
    window.location.hash = ''
    setRoute({ view: 'landing', token: null })
    window.scrollTo({ top: 0 })
  }

  const authenticate = async ({ mode, name, email, password }) => {
    const result = mode === 'signup' ? await api.signup(name, email, password) : await api.login(email, password)
    setToken(result.token)
    setUser(result.user)
    window.location.hash = '#/plan'
    setRoute({ view: 'planner', token: null })
    window.scrollTo({ top: 0 })
  }

  const generate = async (prefs) => {
    setBusy(true)
    setError('')
    try {
      const created = await api.createTrip(prefs)
      setTrip(created)
      await refreshTrips()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const openTrip = async (id) => {
    setBusy(true)
    setError('')
    try {
      setTrip(await api.getTrip(id))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const removeTrip = async (id) => {
    try {
      await api.deleteTrip(id)
      if (trip?.id === id) setTrip(null)
      await refreshTrips()
    } catch (err) {
      setError(err.message)
    }
  }

  const regenerate = async (day, instruction) => {
    if (!trip) return
    setBusy(true)
    setError('')
    try {
      setTrip(await api.regenerateDay(trip.id, day, instruction))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (route.view === 'share') {
    return (
      <div className="share-page">
        <header className="plan-head">
          <div className="plan-head-in">
            <span className="brand">
              <BrandMark />
              <span className="brand-text">
                <b>Travel Itinerary Planner</b>
                <span>Shared, read-only plan</span>
              </span>
            </span>
            <div className="status">
              <span>
                <i /> Read only
              </span>
            </div>
          </div>
        </header>
        {error && (
          <div className="alert" role="alert">
            {error}
            <button className="btn-quiet" onClick={() => setError('')}>
              dismiss
            </button>
          </div>
        )}
        <main className="planner planner-single">
          <div className="col-main">
            {trip ? (
              <ItineraryView
                trip={trip}
                busy={false}
                readOnly
                shareToken={route.token}
                onRegenerate={() => {}}
                onShared={setTrip}
              />
            ) : (
              !error && <div className="skeleton" style={{ height: 260 }} />
            )}
          </div>
        </main>
      </div>
    )
  }

  if (checking) {
    return (
      <div className="boot">
        <BrandMark />
        <p className="muted small">Loading your account...</p>
      </div>
    )
  }

  if (route.view === 'landing') {
    return <Landing onPlan={openPlanner} user={user} onSignIn={() => openPlanner(null)} onSignOut={signOut} />
  }

  if (!user) {
    return (
      <Auth
        mode={authMode}
        onMode={setAuthMode}
        onDone={authenticate}
        onHome={goHome}
        notice={route.view === 'planner' ? 'Log in or create an account to plan a trip.' : ''}
      />
    )
  }

  return (
    <Planner
      health={health}
      user={user}
      trips={trips}
      trip={trip}
      busy={busy}
      error={error}
      seed={seed}
      onHome={goHome}
      onSignOut={signOut}
      onGenerate={generate}
      onOpen={openTrip}
      onDelete={removeTrip}
      onRegenerate={regenerate}
      onDismissError={() => setError('')}
    />
  )
}
