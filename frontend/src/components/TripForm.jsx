import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

const today = () => new Date().toISOString().slice(0, 10)
const plusDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

const INTERESTS = ['food', 'temples', 'history', 'hiking', 'beaches', 'museums', 'nightlife', 'shopping', 'photography']
const SCOPES = [
  ['solo', 'Solo'],
  ['couple', 'Couple'],
  ['group', 'Group'],
]

export default function TripForm({ onSubmit, busy, seed }) {
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState(today())
  const [endDate, setEndDate] = useState(plusDays(today(), 2))
  const [budget, setBudget] = useState(60000)
  const [currency, setCurrency] = useState('INR')
  const [travelers, setTravelers] = useState(1)
  const [scope, setScope] = useState('solo')
  const [pace, setPace] = useState('balanced')
  const [budgetBand, setBudgetBand] = useState('mid')
  const [interests, setInterests] = useState(['food'])
  const [notes, setNotes] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [suggesting, setSuggesting] = useState(false)

  // Coming from a destination card on the landing page fills the destination in.
  useEffect(() => {
    if (seed?.destination) {
      setDestination(seed.destination)
      setSuggestions([])
    }
  }, [seed])

  const days = Math.max(Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1, 1)

  const toggleInterest = (interest) =>
    setInterests((current) =>
      current.includes(interest) ? current.filter((item) => item !== interest) : [...current, interest],
    )

  const suggest = async () => {
    setSuggesting(true)
    try {
      const list = await api.suggest({ interests, budget, days, travelers })
      setSuggestions(list.filter((item) => item.name.toLowerCase() !== destination.trim().toLowerCase()))
    } catch (err) {
      setSuggestions([])
    } finally {
      setSuggesting(false)
    }
  }

  const submit = (event) => {
    event.preventDefault()
    onSubmit({
      destination,
      start_date: startDate,
      end_date: endDate,
      budget_total: Number(budget),
      currency,
      interests,
      pace,
      budget_band: budgetBand,
      scope,
      travelers: Number(travelers),
      notes: notes || null,
    })
  }

  return (
    <form className="panel form" onSubmit={submit}>
      <h2>Plan a trip</h2>
      <p className="panel-sub">Four fields and you are done. Everything else has a sensible default.</p>

      <label className="field">
        <span className="lbl">Destination</span>
        <input
          required
          minLength={2}
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
          placeholder="Kyoto, Japan"
        />
      </label>

      <div className="grid-2">
        <label className="field">
          <span className="lbl">Start</span>
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label className="field">
          <span className="lbl">End</span>
          <input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
      </div>

      <div className="grid-2">
        <label className="field">
          <span className="lbl">Budget, total</span>
          <input type="number" min="1" step="any" value={budget} onChange={(event) => setBudget(event.target.value)} />
        </label>
        <label className="field">
          <span className="lbl">Currency</span>
          <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
            {['INR', 'USD', 'EUR', 'GBP', 'JPY'].map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span className="lbl">Who is going</span>
        <div className="seg" role="group" aria-label="Trip type">
          {SCOPES.map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={scope === value ? 'on' : ''}
              onClick={() => {
                setScope(value)
                if (value === 'couple') setTravelers(2)
                if (value === 'solo') setTravelers(1)
                if (value === 'group' && Number(travelers) < 3) setTravelers(4)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </label>

      <div className="grid-2">
        <label className="field">
          <span className="lbl">Travellers</span>
          <input
            type="number"
            min="1"
            max="20"
            value={travelers}
            onChange={(event) => setTravelers(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="lbl">Pace</span>
          <select value={pace} onChange={(event) => setPace(event.target.value)}>
            <option value="relaxed">Relaxed</option>
            <option value="balanced">Balanced</option>
            <option value="packed">Packed</option>
          </select>
        </label>
      </div>

      <label className="field">
        <span className="lbl">Budget band</span>
        <div className="seg" role="group" aria-label="Budget band">
          {[
            ['budget', 'Budget'],
            ['mid', 'Mid'],
            ['premium', 'Premium'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={budgetBand === value ? 'on' : ''}
              onClick={() => setBudgetBand(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </label>

      <div className="field">
        <span className="lbl">Interests</span>
        <div className="chips">
          {INTERESTS.map((interest) => (
            <button
              type="button"
              key={interest}
              className={`chip ${interests.includes(interest) ? 'on' : ''}`}
              onClick={() => toggleInterest(interest)}
            >
              {interest}
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        <span className="lbl">Anything else? Optional</span>
        <textarea
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Vegetarian food, no early mornings, travelling with a 6-year-old"
        />
      </label>

      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy || destination.trim().length < 2}>
          {busy ? 'Building your days…' : `Generate ${days}-day plan`}
        </button>
        <button type="button" className="btn btn-ghost" onClick={suggest} disabled={suggesting}>
          {suggesting ? 'Thinking…' : 'Not sure where? Suggest a place'}
        </button>
      </div>

      {suggestions.length > 0 && (
        <ul className="suggestions">
          {suggestions.map((item) => (
            <li key={item.name}>
              <button type="button" className="link" onClick={() => setDestination(item.name)}>
                {item.name}
              </button>
              <span className="muted small"> · est. {Math.round(item.estimated_cost)} {currency}</span>
              <p className="muted small">{item.why}</p>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
