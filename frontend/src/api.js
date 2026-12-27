export const US_SIZES = [
  { label: 'XS (0)', short: '0', letter: 'XS', size_num: 1 },
  { label: 'XS (2)', short: '2', letter: 'XS', size_num: 4 },
  { label: 'S (4)', short: '4', letter: 'S', size_num: 8 },
  { label: 'M (6)', short: '6', letter: 'M', size_num: 12 },
  { label: 'M (8)', short: '8', letter: 'M', size_num: 14 },
  { label: 'L (10)', short: '10', letter: 'L', size_num: 16 },
  { label: 'L (12)', short: '12', letter: 'L', size_num: 20 },
  { label: 'XL (14)', short: '14', letter: 'XL', size_num: 24 },
  { label: 'XL (16)', short: '16', letter: 'XL', size_num: 28 },
  { label: 'XXL (18)', short: '18', letter: 'XXL', size_num: 32 },
]

export const BODY_TYPES = [
  { id: 'hourglass', label: 'Hourglass', desc: 'Balanced bust & hips' },
  { id: 'pear', label: 'Pear', desc: 'Fuller hips & thighs' },
  { id: 'athletic', label: 'Athletic', desc: 'Defined shoulders' },
  { id: 'petite', label: 'Petite', desc: 'Compact proportions' },
  { id: 'full bust', label: 'Full Bust', desc: 'Fuller upper frame' },
  { id: 'straight & narrow', label: 'Straight', desc: 'Even vertical line' },
  { id: 'apple', label: 'Apple', desc: 'Softer midsection' },
]

export const CATEGORIES = [
  { id: 'dress', label: 'Dress' },
  { id: 'gown', label: 'Gown' },
  { id: 'top', label: 'Top' },
  { id: 'jumpsuit', label: 'Jumpsuit' },
  { id: 'skirt', label: 'Skirt' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'bottom', label: 'Bottom' },
]

export const CUP_SIZES = ['AA', 'A', 'B', 'C', 'D', 'DD', 'DDD', 'G', 'H']

export async function fetchPrediction(payload, signal) {
  const res = await fetch('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) throw new Error(`Predict failed: ${res.status}`)
  return res.json()
}

export async function fetchRecommendation(payload, signal) {
  const res = await fetch('/api/recommend-size', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) throw new Error(`Recommend failed: ${res.status}`)
  return res.json()
}

export async function fetchCatalog() {
  const res = await fetch('/api/items')
  if (!res.ok) throw new Error(`Catalog failed: ${res.status}`)
  return res.json()
}

export async function fetchModelStats() {
  const res = await fetch('/api/model-stats')
  if (!res.ok) throw new Error(`Stats failed: ${res.status}`)
  return res.json()
}

export async function fetchBrandComparison(payload, signal) {
  const res = await fetch('/api/brand-compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) throw new Error(`Brand compare failed: ${res.status}`)
  return res.json()
}

const TOKEN_KEY = 'fitlume_auth_token'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function authSignup({ name, email, password }) {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || 'Could not create account.')
  return data
}

export async function authLogin({ email, password }) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || 'Invalid email or password.')
  return data
}

export async function authLogout(token) {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  }).catch(() => {})
}

export async function authMe(token) {
  const res = await fetch('/api/auth/me', { headers: authHeaders(token) })
  if (!res.ok) throw new Error('Session expired')
  return res.json()
}

export async function saveUserProfile(token, profile) {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(profile),
  })
  if (!res.ok) throw new Error('Failed to save profile')
  return res.json()
}

export async function fetchUserHistory(token) {
  const res = await fetch('/api/history', { headers: authHeaders(token) })
  if (!res.ok) throw new Error('Failed to load history')
  return res.json()
}

export async function saveUserHistory(token, entry) {
  const res = await fetch('/api/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(entry),
  })
  if (!res.ok) throw new Error('Failed to save prediction')
  return res.json()
}

export async function deleteUserHistory(token, id) {
  const res = await fetch(`/api/history/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  })
  if (!res.ok) throw new Error('Failed to delete history entry')
  return res.json()
}

export function formatHeightImperial(inches) {
  const ft = Math.floor(inches / 12)
  const rem = Math.round(inches % 12)
  return `${ft}'${rem}"`
}

export function inchesToCm(inches) {
  return Math.round(inches * 2.54)
}

export function lbsToKg(lbs) {
  return Math.round(lbs * 0.453592)
}
