import React from 'react'

// All artwork in this file is drawn from scratch as SVG: no stock photos, no
// borrowed images. That keeps the page licence-clean and fast to load.

export function HeroArt() {
  return (
    <svg viewBox="0 0 640 520" role="img" aria-label="Illustrated mountain lake scene with a flight path">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe9cc" />
          <stop offset="55%" stopColor="#f7d9bd" />
          <stop offset="100%" stopColor="#bfe4d6" />
        </linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9fd0c0" />
          <stop offset="100%" stopColor="#7cb9a8" />
        </linearGradient>
        <linearGradient id="mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4f9c8a" />
          <stop offset="100%" stopColor="#2f7d6d" />
        </linearGradient>
        <linearGradient id="near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d6b5c" />
          <stop offset="100%" stopColor="#08463d" />
        </linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d7f0e6" />
          <stop offset="100%" stopColor="#a9dbcd" />
        </linearGradient>
      </defs>

      <rect width="640" height="520" fill="url(#sky)" />
      <circle cx="474" cy="118" r="54" fill="#ffd79a" opacity="0.95" />
      <circle cx="474" cy="118" r="78" fill="#ffd79a" opacity="0.22" />

      {/* far ridge */}
      <path d="M0 300 L96 214 L168 268 L246 196 L330 276 L412 210 L500 282 L584 226 L640 268 L640 520 L0 520 Z" fill="url(#far)" opacity="0.85" />
      {/* mid ridge */}
      <path d="M0 344 L84 276 L170 330 L252 262 L348 342 L438 286 L520 344 L600 300 L640 330 L640 520 L0 520 Z" fill="url(#mid)" />
      {/* snow caps */}
      <path d="M246 196 L276 222 L258 226 L246 214 L232 226 L214 222 Z" fill="#f2fbf7" opacity="0.9" />
      <path d="M412 210 L440 234 L424 238 L412 226 L398 238 L384 234 Z" fill="#f2fbf7" opacity="0.85" />
      {/* lake */}
      <path d="M0 402 L640 386 L640 520 L0 520 Z" fill="url(#water)" />
      <path d="M0 402 L640 386 L640 402 L0 420 Z" fill="#ffffff" opacity="0.35" />
      {/* near hills */}
      <path d="M0 430 L70 400 L150 436 L232 404 L316 442 L404 412 L500 446 L580 418 L640 440 L640 520 L0 520 Z" fill="url(#near)" opacity="0.92" />
      {/* pines */}
      <g fill="#06413a" opacity="0.9">
        <path d="M118 436 l12 -30 l12 30 z" />
        <path d="M126 452 l10 -24 l10 24 z" />
        <path d="M468 446 l13 -32 l13 32 z" />
        <path d="M540 432 l11 -26 l11 26 z" />
      </g>
      {/* flight path */}
      <path d="M64 258 C 190 150, 330 128, 512 190" fill="none" stroke="#0a4f45" strokeWidth="2.4" strokeDasharray="7 9" strokeLinecap="round" opacity="0.75" />
      <g transform="translate(512 190) rotate(24)">
        <path d="M0 0 L-22 8 L-14 0 L-22 -8 Z" fill="#0a4f45" />
      </g>
      {/* birds */}
      <g stroke="#0a4f45" strokeWidth="2" fill="none" opacity="0.5" strokeLinecap="round">
        <path d="M330 96 q8 -8 16 0" />
        <path d="M356 112 q7 -7 14 0" />
      </g>
    </svg>
  )
}

const PALETTES = {
  jaipur: ['#fde3c8', '#f6b98e', '#8c3f2a', '#5e2a1c'],
  udaipur: ['#e2f1ec', '#a9d8ca', '#0d6b5c', '#08463d'],
  goa: ['#fdeacb', '#f7c98d', '#1c7f74', '#0a4f45'],
  manali: ['#e6eef7', '#b9cfe6', '#2b4a6f', '#16324f'],
}

export function DestArt({ kind = 'jaipur' }) {
  const [skyA, skyB, ink, deep] = PALETTES[kind] || PALETTES.jaipur
  const gid = `d-${kind}`
  return (
    <svg viewBox="0 0 400 250" role="img" aria-label={`Illustration of ${kind}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyA} />
          <stop offset="100%" stopColor={skyB} />
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill={`url(#${gid})`} />
      <circle cx="316" cy="64" r="30" fill="#fff" opacity="0.55" />

      {kind === 'jaipur' && (
        <g>
          <path d="M0 214 L400 202 L400 250 L0 250 Z" fill={deep} opacity="0.9" />
          <g fill={ink}>
            <path d="M116 210 L116 152 L284 152 L284 210 Z" />
            <path d="M132 152 q10 -20 20 0 z" />
            <path d="M190 152 q10 -20 20 0 z" />
            <path d="M248 152 q10 -20 20 0 z" />
            <rect x="196" y="124" width="8" height="16" />
            <circle cx="200" cy="120" r="5" />
          </g>
          <g fill={deep} opacity="0.7">
            <path d="M128 210 L128 178 q7 -11 14 0 L142 210 Z" />
            <path d="M156 210 L156 178 q7 -11 14 0 L170 210 Z" />
            <path d="M184 210 L184 178 q7 -11 14 0 L198 210 Z" />
            <path d="M212 210 L212 178 q7 -11 14 0 L226 210 Z" />
            <path d="M240 210 L240 178 q7 -11 14 0 L254 210 Z" />
            <path d="M268 210 L268 178 q7 -11 14 0 L282 210 Z" />
          </g>
        </g>
      )}

      {kind === 'udaipur' && (
        <g>
          <path d="M0 196 L400 186 L400 250 L0 250 Z" fill="#8ecdbc" opacity="0.75" />
          <g fill={ink}>
            <rect x="130" y="150" width="140" height="46" rx="3" />
            <path d="M180 150 q20 -34 40 0 z" />
            <circle cx="200" cy="112" r="9" />
            <rect x="150" y="132" width="14" height="18" />
            <rect x="236" y="132" width="14" height="18" />
          </g>
          <g fill={deep} opacity="0.55">
            <rect x="146" y="160" width="12" height="16" />
            <rect x="172" y="160" width="12" height="16" />
            <rect x="198" y="160" width="12" height="16" />
            <rect x="224" y="160" width="12" height="16" />
            <rect x="248" y="160" width="12" height="16" />
          </g>
          <path d="M0 214 q60 -8 120 0 t120 0 t160 0" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.5" />
        </g>
      )}

      {kind === 'goa' && (
        <g>
          <path d="M0 190 L400 182 L400 250 L0 250 Z" fill="#59b6ab" opacity="0.8" />
          <path d="M0 206 q50 8 100 0 t100 0 t100 0 t100 0" stroke="#ffffff" strokeWidth="3" fill="none" opacity="0.6" />
          <g stroke={deep} strokeWidth="6" fill="none" strokeLinecap="round">
            <path d="M96 214 C 96 168, 84 140, 66 118" />
            <path d="M96 214 C 100 172, 116 146, 138 126" />
          </g>
          <g fill={ink}>
            <path d="M66 118 q-26 -10 -40 8 q24 6 40 -8z" />
            <path d="M66 118 q26 -12 44 4 q-24 8 -44 -4z" />
            <path d="M138 126 q-24 -12 -40 4 q22 8 40 -4z" />
            <path d="M138 126 q26 -8 40 10 q-24 4 -40 -10z" />
          </g>
          <path d="M280 214 q16 -30 44 -34 q-8 26 -44 34z" fill={deep} opacity="0.8" />
        </g>
      )}

      {kind === 'manali' && (
        <g>
          <path d="M0 200 L86 118 L150 176 L226 96 L312 182 L400 128 L400 250 L0 250 Z" fill={ink} opacity="0.9" />
          <path d="M226 96 L262 132 L240 136 L226 120 L210 136 L188 132 Z" fill="#ffffff" opacity="0.92" />
          <path d="M86 118 L112 146 L94 150 L86 140 L74 150 L56 146 Z" fill="#ffffff" opacity="0.85" />
          <path d="M0 224 L400 212 L400 250 L0 250 Z" fill={deep} />
          <g fill={deep}>
            <path d="M52 224 l10 -26 l10 26 z" />
            <path d="M78 226 l9 -22 l9 22 z" />
            <path d="M330 220 l11 -28 l11 28 z" />
          </g>
        </g>
      )}
    </svg>
  )
}

export function Icon({ name }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  switch (name) {
    case 'wallet':
      return <svg {...common}><path d="M3 7h15a3 3 0 0 1 3 3v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11" /><path d="M16 13h2" /></svg>
    case 'route':
      return <svg {...common}><circle cx="6" cy="18" r="2.4" /><circle cx="18" cy="6" r="2.4" /><path d="M8.4 18H14a4 4 0 0 0 0-8H9a4 4 0 0 1 0-8" /></svg>
    case 'refresh':
      return <svg {...common}><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 5v6h-6" /></svg>
    case 'link':
      return <svg {...common}><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" /></svg>
    case 'download':
      return <svg {...common}><path d="M12 4v10" /><path d="M8 11l4 4 4-4" /><path d="M4 19h16" /></svg>
    case 'save':
      return <svg {...common}><path d="M6 4h9l4 4v12H6z" /><path d="M9 4v5h6" /><path d="M9 14h6" /></svg>
    case 'spark':
      return <svg {...common}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /></svg>
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>
  }
}

export function BrandMark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M12 3c3 3.2 5 5.9 5 8.7A5 5 0 0 1 7 11.7C7 8.9 9 6.2 12 3z" fill="#fbf7f1" />
        <circle cx="12" cy="11.6" r="2.1" fill="#e2603c" />
      </svg>
    </span>
  )
}
