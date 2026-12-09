// Thin fetch wrapper. One place decides the base URL and error shape.
const BASE = (import.meta.env.VITE_API_BASE || 'http://localhost:8000').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`
    try {
      const body = await response.json()
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail ?? body)
    } catch (_) {
      /* keep the status text */
    }
    throw new Error(detail)
  }
  const type = response.headers.get('content-type') || ''
  return type.includes('application/json') ? response.json() : response.text()
}

export const api = {
  health: () => request('/health'),
  suggest: ({ interests, budget, days, travelers }) => {
    const params = new URLSearchParams()
    interests.forEach((interest) => params.append('interests', interest))
    params.set('budget_total', budget)
    params.set('days', days)
    params.set('travelers', travelers)
    return request(`/api/destinations/suggest?${params.toString()}`)
  },
  createTrip: (prefs) => request('/api/trips', { method: 'POST', body: JSON.stringify(prefs) }),
  listTrips: () => request('/api/trips'),
  getTrip: (id) => request(`/api/trips/${id}`),
  deleteTrip: (id) => request(`/api/trips/${id}`, { method: 'DELETE' }),
  regenerateDay: (id, day, instruction) =>
    request(`/api/trips/${id}/regenerate-day`, {
      method: 'POST',
      body: JSON.stringify({ day, instruction: instruction || null }),
    }),
  share: (id) => request(`/api/trips/${id}/share`, { method: 'POST' }),
  readShared: (token) => request(`/api/share/${token}`),
  exportMarkdown: (id) => request(`/api/trips/${id}/export?format=markdown`),
  baseUrl: BASE,
}
