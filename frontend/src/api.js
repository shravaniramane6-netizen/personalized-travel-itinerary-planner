// Thin fetch wrapper. One place decides the base URL, the auth header and the
// error shape.
const BASE = (import.meta.env.VITE_API_BASE || 'http://localhost:8000').replace(/\/$/, '')
const TOKEN_KEY = 'tp_token'

let token = ''
try {
  token = localStorage.getItem(TOKEN_KEY) || ''
} catch (_) {
  /* private mode without storage: stay signed out */
}

let onUnauthorized = null

export function setToken(next) {
  token = next || ''
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch (_) {
    /* ignore */
  }
}

export function getToken() {
  return token
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}${path}`, { ...options, headers })
  if (!response.ok) {
    if (response.status === 401 && onUnauthorized) onUnauthorized()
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
  signup: (name, email, password) =>
    request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/api/auth/me'),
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
  readShared: (token_) => request(`/api/share/${token_}`),
  exportMarkdown: (id) => request(`/api/trips/${id}/export?format=markdown`),
  exportSharedMarkdown: (shareToken) => request(`/api/share/${shareToken}/export?format=markdown`),
  baseUrl: BASE,
}
