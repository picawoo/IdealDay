import { ApiError } from '../../shared/api/client.ts'

export const sessionKey = 'ideal-day.session.v1'
export interface TabSession {
  token: string
  email: string
  logoutId: string
}

// These fields only pre-filter input. The API has to authenticate this exact
// bearer before sub may be used to select a workspace.
export function claims(value: string) {
  const segments = value.split('.')
  if (segments.length === 3 && segments.every(segment => /^[\w-]+$/.test(segment))) {
    try {
      const { sub, exp } = JSON.parse(atob(segments[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (typeof sub === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sub)
        && Number.isSafeInteger(exp) && Number.isSafeInteger(exp * 1000) && exp * 1000 > Date.now()) {
        return { id: sub, expires: exp * 1000 }
      }
    } catch { /* Invalid base64 or payload. */ }
  }
  throw new ApiError(401, 'UNAUTHORIZED')
}

export function forgetTab() {
  try {
    window.sessionStorage.removeItem(sessionKey)
  } catch {
    // Storage may be disabled. Never fall back to persistent storage.
  }
}

export function rememberTab(session: TabSession) {
  try {
    window.sessionStorage.setItem(sessionKey, JSON.stringify(session))
  } catch {
    forgetTab()
  }
}

export function storedTab(): TabSession | null {
  let raw: string | null
  try {
    raw = window.sessionStorage.getItem(sessionKey)
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    const record = JSON.parse(raw)
    if (typeof record.token === 'string' && typeof record.email === 'string'
      && /^[^\s@]+@[^\s@]+$/.test(record.email) && typeof record.logoutId === 'string'
      && /^[a-f0-9-]{36}$/i.test(record.logoutId)) return record
  } catch { /* Treat partial or corrupted records as expired. */ }
  throw new ApiError(401, 'UNAUTHORIZED')
}
