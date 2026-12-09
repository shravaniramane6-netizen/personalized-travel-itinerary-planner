import React, { useState } from 'react'
import { api } from '../api.js'
import DayCard from './DayCard.jsx'

function download(filename, text, type = 'text/markdown') {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function ItineraryView({ trip, busy, readOnly = false, onRegenerate, onShared }) {
  const [shareLink, setShareLink] = useState('')
  const [notice, setNotice] = useState('')

  const { itinerary, preferences } = trip
  const spent = itinerary.total_estimated_cost || 0
  const budget = preferences.budget_total || 1
  const used = Math.min(Math.round((spent / budget) * 100), 100)

  const share = async () => {
    try {
      const result = await api.share(trip.id)
      // A page link rather than the raw API URL: it opens the app in read-only mode.
      const link = `${window.location.origin}/?share=${result.share_token}`
      setShareLink(link)
      onShared?.({ ...trip, share_token: result.share_token })
      setNotice('Read-only link created. Anyone with it can open the plan.')
    } catch (err) {
      setNotice(err.message)
    }
  }

  const exportMarkdown = async () => {
    try {
      const text = await api.exportMarkdown(trip.id)
      download(`${trip.id}-itinerary.md`, text)
    } catch (err) {
      setNotice(err.message)
    }
  }

  return (
    <div className="itinerary">
      <div className="card">
        <div className="itinerary-head">
          <div>
            <h2>{itinerary.title}</h2>
            <p className="muted">
              {preferences.destination} · {preferences.start_date} to {preferences.end_date} ·{' '}
              {preferences.travelers} traveller{preferences.travelers > 1 ? 's' : ''} · {preferences.pace} pace
            </p>
            <p>{itinerary.summary}</p>
          </div>
          <span className={`badge ${itinerary.generated_by === 'gemini' ? 'badge-ok' : 'badge-warn'}`}>
            {itinerary.generated_by === 'gemini' ? 'Gemini' : 'Sample data'}
          </span>
        </div>

        <div className="budget">
          <div className="budget-row">
            <strong>{Math.round(spent)} {itinerary.currency}</strong>
            <span className="muted small">of {Math.round(budget)} {itinerary.currency} budget</span>
          </div>
          <div className="bar">
            <div className={`bar-fill ${used > 95 ? 'bar-over' : ''}`} style={{ width: `${used}%` }} />
          </div>
        </div>

        <div className="actions">
          {!readOnly && <button className="ghost" onClick={share}>Create share link</button>}
          <button className="ghost" onClick={exportMarkdown}>Export markdown</button>
          <button
            className="ghost"
            onClick={() => download(`${trip.id}-itinerary.json`, JSON.stringify(itinerary, null, 2), 'application/json')}
          >
            Export JSON
          </button>
        </div>

        {shareLink && (
          <p className="notice">
            {notice} <code>{shareLink}</code>
          </p>
        )}

        {itinerary.tips?.length > 0 && (
          <ul className="tips">
            {itinerary.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        )}
      </div>

      {itinerary.days.map((day) => (
        <DayCard
          key={day.day}
          day={day}
          currency={itinerary.currency}
          busy={busy || readOnly}
          onRegenerate={onRegenerate}
        />
      ))}
    </div>
  )
}
