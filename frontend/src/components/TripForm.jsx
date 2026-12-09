import React, { useState } from 'react'
import { api } from '../api.js'

const today = () => new Date().toISOString().slice(0, 10)
const plusDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

const INTERESTS = ['food', 'temples', 'history', 'hiking', 'beaches', 'museums', 'nightlife', 'shopping', 'photography']

export default function TripForm({ onSubmit, busy }) {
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

  const days = Math.max(Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1, 1)

  const toggleInterest = (interest) =>
    setInterests((current) =>
      current.includes(interest) ? current.filter((item) => item !== interest) : [...current, interest],
    )

  const suggest = async () => {
    setSuggesting(true)
    try {
      const list = await api.suggest({ interests, budget, days, travelers })
      // Do not suggest the place the traveller already typed.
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
    <form className="card form" onSubmit={submit}>
      <h2>Plan a trip</h2>

      <label>
        Destination
        <input
          required
          minLength={2}
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
          placeholder="Kyoto, Japan"
        />
      </label>

      <div className="row">
        <label>
          Start
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          End
          <input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
      </div>

      <div className="row">
        <label>
          Budget (total)
          <input type="number" min="1" step="500" value={budget} onChange={(event) => setBudget(event.target.value)} />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
            {['INR', 'USD', 'EUR', 'GBP', 'JPY'].map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="row">
        <label>
          Travellers
          <input
            type="number"
            min="1"
            max="20"
            value={travelers}
            onChange={(event) => setTravelers(event.target.value)}
          />
        </label>
        <label>
          Trip type
          <select value={scope} onChange={(event) => setScope(event.target.value)}>
            <option value="solo">Solo</option>
            <option value="couple">Couple</option>
            <option value="group">Group</option>
          </select>
        </label>
      </div>

      <div className="row">
        <label>
          Pace
          <select value={pace} onChange={(event) => setPace(event.target.value)}>
            <option value="relaxed">Relaxed</option>
            <option value="balanced">Balanced</option>
            <option value="packed">Packed</option>
          </select>
        </label>
        <label>
          Budget band
          <select value={budgetBand} onChange={(event) => setBudgetBand(event.target.value)}>
            <option value="budget">Budget</option>
            <option value="mid">Mid</option>
            <option value="premium">Premium</option>
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Interests</legend>
        <div className="chips">
          {INTERESTS.map((interest) => (
            <button
              type="button"
              key={interest}
              className={`chip ${interests.includes(interest) ? 'chip-on' : ''}`}
              onClick={() => toggleInterest(interest)}
            >
              {interest}
            </button>
          ))}
        </div>
      </fieldset>

      <label>
        Anything else? (optional)
        <textarea
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Vegetarian food, no early mornings, travelling with a 6-year-old"
        />
      </label>

      <div className="actions">
        <button className="primary" type="submit" disabled={busy || destination.trim().length < 2}>
          {busy ? 'Working…' : `Generate ${days}-day plan`}
        </button>
        <button type="button" className="ghost" onClick={suggest} disabled={suggesting}>
          {suggesting ? 'Thinking…' : 'Suggest destinations'}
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
