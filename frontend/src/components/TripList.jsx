import React from 'react'

export default function TripList({ trips, activeId, onOpen, onDelete }) {
  return (
    <div className="panel">
      <h2>Saved trips</h2>
      {trips.length === 0 ? (
        <p className="panel-sub" style={{ marginBottom: 0 }}>
          Nothing saved yet. Anything you generate lands here.
        </p>
      ) : (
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
      )}
    </div>
  )
}
