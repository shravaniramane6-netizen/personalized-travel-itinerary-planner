import React from 'react'
import { BrandMark, DestArt, HeroArt, Icon } from './Art.jsx'

const STEPS = [
  {
    title: 'Set the trip',
    body: 'Where you are going, your dates, what you can spend, who is coming and how fast you like to move.',
  },
  {
    title: 'We build the days',
    body: 'Gemini drafts each day. The optimiser orders the stops, adds travel time and keeps the total inside your budget.',
  },
  {
    title: 'Tweak, share, go',
    body: 'Rewrite a single day in a sentence, send a read-only link, or export the plan to Markdown or JSON.',
  },
]

const FEATURES = [
  { icon: 'wallet', title: 'Budget-aware days', body: 'Every day shows what it costs, and the running total stays under the number you set.' },
  { icon: 'route', title: 'Route-ordered', body: 'Stops are sequenced to cut backtracking, with travel time between them.' },
  { icon: 'refresh', title: 'Rewrite one day', body: 'Ask for more street food or less walking. The rest of the plan stays exactly as it was.' },
  { icon: 'link', title: 'Share a link', body: 'A read-only page anyone can open, no account and no app needed.' },
  { icon: 'download', title: 'Export anywhere', body: 'Markdown for a doc, JSON for a spreadsheet or your own tooling.' },
  { icon: 'save', title: 'Trips stay saved', body: 'Come back later and the plan is still there, in a real database.' },
]

const DESTINATIONS = [
  { key: 'jaipur', name: 'Jaipur', line: 'Forts, pink streets and Rajasthani food' },
  { key: 'udaipur', name: 'Udaipur', line: 'Lakes, palaces and slow evenings' },
  { key: 'goa', name: 'Goa', line: 'Beaches, shacks and old Portuguese lanes' },
  { key: 'manali', name: 'Manali', line: 'Mountain air, trails and long views' },
]

export default function Landing({ onPlan, user, onSignIn, onSignOut }) {
  return (
    <>
      <header className="nav">
        <div className="nav-in">
          <a className="brand" href="#top">
            <BrandMark />
            <span className="brand-text">
              <b>Travel Itinerary Planner</b>
              <span>Day plans that fit the budget</span>
            </span>
          </a>
          <nav className="nav-links">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#places">Destinations</a>
          </nav>
          <div className="nav-account">
            {user ? (
              <>
                <span className="who" title={user.email}>
                  {user.name}
                </span>
                <button className="btn btn-primary btn-sm nav-cta" onClick={() => onPlan()}>
                  My trips
                </button>
                <button className="btn btn-quiet btn-sm" onClick={onSignOut}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost btn-sm" onClick={onSignIn}>
                  Log in
                </button>
                <button className="btn btn-primary btn-sm nav-cta" onClick={() => onPlan()}>
                  Plan a trip
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div>
            <span className="eyebrow">
              <Icon name="spark" /> AI itinerary planner
            </span>
            <h1>
              A trip that fits your budget, planned <em>hour by hour</em>.
            </h1>
            <p className="lede">
              Tell the planner where you are going, your dates and what you can spend. You get a day-by-day plan with
              real timings, real costs and a route that does not zigzag across the city.
            </p>
            <div className="hero-cta">
              <button className="btn btn-primary" onClick={() => onPlan()}>
                Plan my trip
              </button>
              <a className="btn btn-ghost" href="#how">
                See how it works
              </a>
            </div>
            <div className="hero-trust">
              <span>
                <i className="dot" /> Powered by Gemini
              </span>
              <span>
                <i className="dot" /> Private to your account
              </span>
              <span>
                <i className="dot" /> Free to use
              </span>
            </div>
          </div>

          <div className="poster">
            <span className="poster-chip">Jaipur · 2 days</span>
            <HeroArt />
            <div className="poster-float">
              <span className="pf-time">08:30</span>
              <span className="pf-body">
                <b>Amber Fort, before the crowds</b>
                <span>90 min · 500 INR · Amer, Jaipur</span>
              </span>
            </div>
          </div>
        </section>

        <section className="section" id="how">
          <div className="section-head">
            <p className="kicker">How it works</p>
            <h2>Three steps from a rough idea to a plan you can follow</h2>
            <p>No forms full of dropdowns, no blank page. Fill in what you know and the planner fills in the rest.</p>
          </div>
          <div className="steps">
            {STEPS.map((step, index) => (
              <article className="step" key={step.title}>
                <div className="step-num">{index + 1}</div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="features">
          <div className="section-head">
            <p className="kicker">What you get</p>
            <h2>Built around the parts of trip planning that actually take time</h2>
          </div>
          <div className="features">
            {FEATURES.map((feature) => (
              <article className="feature" key={feature.title}>
                <span className="ico">
                  <Icon name={feature.icon} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="places">
          <div className="section-head">
            <p className="kicker">Popular right now</p>
            <h2>Start from a place, or type your own</h2>
            <p>These are just shortcuts. Anywhere the planner can describe, it can plan.</p>
          </div>
          <div className="dests">
            {DESTINATIONS.map((place) => (
              <button className="dest" key={place.key} onClick={() => onPlan(place.name)}>
                <DestArt kind={place.key} />
                <span className="dest-body">
                  <b>{place.name}</b>
                  <span>{place.line}</span>
                  <span className="dest-go">
                    Plan this trip <span aria-hidden="true">→</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="cta-band">
            <div>
              <h2>Give it a destination, a date and a number. Get a plan back in seconds.</h2>
              <p>Free, no account, and every plan can be shared or exported.</p>
            </div>
            <button className="btn" onClick={() => onPlan()}>
              Open the planner
            </button>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-in">
          <span>Travel Itinerary Planner · built for the Skill Wallet capstone</span>
          <span>
            Illustration and artwork are original SVGs made for this project. Plans are generated with Gemini and
            checked by a deterministic optimiser.
          </span>
        </div>
      </footer>
    </>
  )
}
