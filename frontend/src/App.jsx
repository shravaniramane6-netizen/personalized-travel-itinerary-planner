import React, { useEffect, useState } from 'react'
import { api } from './api.js'
import TripForm from './components/TripForm.jsx'
import ItineraryView from './components/ItineraryView.jsx'
import TripList from './components/TripList.jsx'

export default function App() {
  const [health, setHealth] = useState(null)
  const [trips, setTrips] = useState([])
  const [trip, setTrip] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sharedView, setSharedView] = useState(false)

  const refreshTrips = async () => {
    try {
      setTrips(await api.listTrips())
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    // A ?share=<token> link opens the trip read-only, with no form or trip list.
    const token = new URLSearchParams(window.location.search).get('share')
    if (token) {
      setSharedView(true)
      api.readShared(token).then(setTrip).catch((err) => setError(err.message))
    }
    api.health().then(setHealth).catch((err) => setError(err.message))
    refreshTrips()
  }, [])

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

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">TP</span>
          <div>
            <h1>Travel Itinerary Planner</h1>
            <p className="muted small">AI-built day plans, budget-aware, route-optimised</p>
          </div>
        </div>
        {health && (
          <div className="badges">
            <span className={`badge ${health.gemini === 'configured' ? 'badge-ok' : 'badge-warn'}`}>
              Gemini: {health.gemini}
            </span>
            <span className="badge">Storage: {health.storage}</span>
          </div>
        )}
      </header>

      {error && (
        <div className="alert" role="alert">
          {error}
          <button className="link" onClick={() => setError('')}>dismiss</button>
        </div>
      )}

      <main className={`layout ${sharedView ? 'layout-single' : ''}`}>
        {!sharedView && (
          <section className="column left">
            <TripForm onSubmit={generate} busy={busy} />
            <TripList trips={trips} activeId={trip?.id} onOpen={openTrip} onDelete={removeTrip} />
          </section>
        )}
        <section className="column right">
          {trip ? (
            <ItineraryView
              trip={trip}
              busy={busy}
              readOnly={sharedView}
              onRegenerate={regenerate}
              onShared={setTrip}
            />
          ) : (
            <div className="empty">
              <h2>{sharedView ? 'Loading shared trip…' : 'No trip open'}</h2>
              <p className="muted">
                Fill in where you want to go, your dates and budget, then generate a plan. Saved trips stay in the list
                on the left.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
