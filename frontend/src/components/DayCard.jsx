import React, { useState } from 'react'

export default function DayCard({ day, currency, busy, onRegenerate }) {
  const [instruction, setInstruction] = useState('')
  const [open, setOpen] = useState(false)

  return (
    <article className="day">
      <header className="day-head">
        <div>
          <h3>
            Day {day.day} <span className="muted small">· {day.date}</span>
          </h3>
          <p className="theme">{day.theme}</p>
        </div>
        <div className="day-meta">
          <span className="pill">
            {Math.round(day.estimated_cost)} {currency}
          </span>
          <span className="pill">{day.travel_minutes} min travel</span>
        </div>
      </header>

      <ol className="acts">
        {day.activities.map((activity, index) => (
          <li className="act" key={`${activity.title}-${index}`}>
            <span className="act-time">{activity.start_time}</span>
            <div>
              <p className="act-title">
                {activity.title}
                <span className={`kind kind-${activity.kind}`}>{activity.kind}</span>
              </p>
              <p className="act-sub">
                {activity.duration_minutes} min
                {activity.area ? ` · ${activity.area}` : ''}
                {activity.estimated_cost ? ` · ${Math.round(activity.estimated_cost)} ${currency}` : ' · free'}
                {activity.notes ? ` · ${activity.notes}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {day.warnings?.length > 0 && (
        <ul className="warnings">
          {day.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {!busy && (
        <div className="day-actions">
          {open ? (
            <div className="regen">
              <input
                value={instruction}
                onChange={(event) => setInstruction(event.target.value)}
                placeholder="e.g. more street food, less walking"
                maxLength={300}
              />
              <button
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => {
                  onRegenerate(day.day, instruction)
                  setOpen(false)
                  setInstruction('')
                }}
              >
                Rewrite day
              </button>
              <button className="btn-quiet" onClick={() => setOpen(false)}>
                cancel
              </button>
            </div>
          ) : (
            <button className="btn-quiet" onClick={() => setOpen(true)} disabled={busy}>
              Rewrite this day
            </button>
          )}
        </div>
      )}
    </article>
  )
}
