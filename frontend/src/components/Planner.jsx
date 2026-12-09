import React from 'react'
import TripForm from './TripForm.jsx'
import ItineraryView from './ItineraryView.jsx'
import TripList from './TripList.jsx'
import { BrandMark } from './Art.jsx'

export default function Planner({
  health,
  user,
  trips,
  trip,
  busy,
  error,
  seed,
  onHome,
  onSignOut,
  onGenerate,
  onOpen,
  onDelete,
  onRegenerate,
  onDismissError,
}) {
  return (
    <>
      <header className="plan-head">
        <div className="plan-head-in">
          <button className="brand" onClick={onHome} style={{ background: 'none', border: 0, cursor: 'pointer' }}>
            <BrandMark />
            <span className="brand-text">
              <b>Travel Itinerary Planner</b>
              <span>Plan a trip</span>
            </span>
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onHome} style={{ marginLeft: 'auto' }}>
            Back to home
          </button>
          {user && (
            <div className="account">
              <span className="who" title={user.email}>
                {user.name}
              </span>
              <button className="btn btn-quiet btn-sm" onClick={onSignOut}>
                Log out
              </button>
            </div>
          )}
          {health && (
            <div className="status">
              <span>
                <i className={health.gemini === 'configured' ? '' : 'warn'} /> Gemini {health.gemini}
              </span>
              <span>
                <i /> {health.storage}
              </span>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="alert" role="alert">
          {error}
          <button className="btn-quiet" onClick={onDismissError}>
            dismiss
          </button>
        </div>
      )}

      <main className="planner">
        <div className="col-side">
          <TripForm onSubmit={onGenerate} busy={busy} seed={seed} />
          <TripList trips={trips} activeId={trip?.id} onOpen={onOpen} onDelete={onDelete} />
        </div>
        <div className="col-main">
          {trip ? (
            <ItineraryView trip={trip} busy={busy} onRegenerate={onRegenerate} onShared={() => {}} />
          ) : busy ? (
            <div className="itinerary">
              <div className="skeleton" style={{ height: 220 }} />
              <div className="skeleton" style={{ height: 180 }} />
              <div className="skeleton" style={{ height: 180 }} />
            </div>
          ) : (
            <div className="empty">
              <h2>Your plan will appear here</h2>
              <p>
                Fill in the destination, dates and budget on the left, then generate. Saved trips stay in the list
                underneath, so you can pick one up later.
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
