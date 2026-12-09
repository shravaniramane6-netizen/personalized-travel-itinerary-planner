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

export default function ItineraryView({ trip, busy, readOnly = false, shareToken, onRegenerate, onShared }) {
  const [shareLink, setShareLink] = useState('')
  const [notice, setNotice] = useState('')

  const { itinerary, preferences } = trip
  const spent = itinerary.total_estimated_cost || 0
  const budget = preferences.budget_total || 1
  const used = Math.min(Math.round((spent / budget) * 100), 100)

  const share = async () => {
    try {
      const result = await api.share(trip.id)
      const link = `${window.location.origin}/?share=${result.share_token}`
      setShareLink(link)
      onShared?.({ ...trip, share_token: result.share_token })
      setNotice('Read-only link created. Anyone with it can open this plan.')
    } catch (err) {
      setNotice(err.message)
    }
  }

  const exportMarkdown = async () => {
    try {
      // A shared, signed-out view exports through the share token instead of
      // the owner-only route.
      const text = readOnly && shareToken ? await api.exportSharedMarkdown(shareToken) : await api.exportMarkdown(trip.id)
      download(`${trip.id}-itinerary.md`, text)
    } catch (err) {
      setNotice(err.message)
    }
  }

  return (
    <div className="itinerary">
      <section className="itin-summary">
        <div className="itin-top">
          <div>
            <h2>{itinerary.title}</h2>
            <div className="meta-chips">
              <span className="meta gemini">
                {itinerary.generated_by === 'gemini' ? 'Gemini plan' : 'Sample data'}
              </span>
              <span className="meta">{preferences.destination}</span>
              <span className="meta">
                {preferences.start_date} to {preferences.end_date}
              </span>
              <span className="meta">
                {preferences.travelers} traveller{preferences.travelers > 1 ? 's' : ''}
              </span>
              <span className="meta">{preferences.pace} pace</span>
              <span className="meta">{itinerary.days.length} days</span>
            </div>
          </div>
        </div>

        <p className="summary-text">{itinerary.summary}</p>

        <div className="budget">
          <div className="budget-row">
            <strong>
              {Math.round(spent)} {itinerary.currency}
            </strong>
            <span className="muted small">
              of {Math.round(budget)} {itinerary.currency} budget · {used}% used
            </span>
          </div>
          <div className={`meter ${used > 95 ? 'over' : ''}`}>
            <i style={{ width: `${used}%` }} />
          </div>
        </div>

        <div className="itin-actions">
          {!readOnly && (
            <button className="btn btn-primary btn-sm" onClick={share}>
              Create share link
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={exportMarkdown}>
            Export markdown
          </button>
          <button
            className="btn btn-ghost btn-sm"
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
      </section>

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
