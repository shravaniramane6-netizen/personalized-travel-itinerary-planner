import React from 'react'

export default function TripList({ trips, activeId, onOpen, onDelete }) {
  if (!trips.length) {
    return (
      <div className="card">
        <h2>Saved trips</h2>
        <p className="muted small">Nothing saved yet. Generated trips appear here.</p>
      </div>
    )
  }

  return (
    <div className="card">
      <h2>Saved trips</h2>
      <ul className="trip-list">
        {trips.map((trip) => (
          <li key={trip.id} className={trip.id === activeId ? 'active' : ''}>
            <button className="link" onClick={() => onOpen(trip.id)}>
              <span className="trip-title">{trip.title}</span>
              <span className="muted small">
                {trip.destination} · {trip.start_date} to {trip.end_date}
              </span>
            </button>
            <button className="link danger" onClick={() => onDelete(trip.id)} title="Delete trip">
              delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
