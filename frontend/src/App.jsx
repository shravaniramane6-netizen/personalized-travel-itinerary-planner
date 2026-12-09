import React, { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'
import Landing from './components/Landing.jsx'
import Planner from './components/Planner.jsx'
import ItineraryView from './components/ItineraryView.jsx'
import { BrandMark } from './components/Art.jsx'

const readRoute = () => {
  const params = new URLSearchParams(window.location.search)
  if (params.get('share')) return { view: 'share', token: params.get('share') }
  const hash = window.location.hash.replace(/^#\/?/, '')
  return { view: hash === 'plan' ? 'planner' : 'landing', token: null }
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [seed, setSeed] = useState(null)
  const [health, setHealth] = useState(null)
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

  useEffect(() => {
    const onRouteChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', onRouteChange)
    api.health().then(setHealth).catch((err) => setError(err.message))
    if (route.view === 'share') {
      api.readShared(route.token).then(setTrip).catch((err) => setError(err.message))
    } else {
      refreshTrips()
    }
    return () => window.removeEventListener('hashchange', onRouteChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openPlanner = (destination) => {
    setSeed(destination ? { destination, at: Date.now() } : null)
    window.location.hash = '#/plan'
    setRoute({ view: 'planner', token: null })
    window.scrollTo({ top: 0 })
  }

  const goHome = () => {
    window.location.hash = ''
    setRoute({ view: 'landing', token: null })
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
              <ItineraryView trip={trip} busy={false} readOnly onRegenerate={() => {}} onShared={setTrip} />
            ) : (
              !error && <div className="skeleton" style={{ height: 260 }} />
            )}
          </div>
        </main>
      </div>
    )
  }

  if (route.view === 'landing') {
    return <Landing onPlan={openPlanner} />
  }

  return (
    <Planner
      health={health}
      trips={trips}
      trip={trip}
      busy={busy}
      error={error}
      seed={seed}
      onHome={goHome}
      onGenerate={generate}
      onOpen={openTrip}
      onDelete={removeTrip}
      onRegenerate={regenerate}
      onDismissError={() => setError('')}
    />
  )
}
