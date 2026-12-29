import { parseDate } from '../../shared/lib/calendar.ts'
import { claims, forgetTab, rememberTab, storedTab } from './tabSession.ts'
import type { TabSession } from './tabSession.ts'
import { useSyncExternalStore } from 'react'
import { ApiError, apiRequest } from '../../shared/api/client.ts'
import { requireWorkspace, selectWorkspace, workspaceVersion } from '../../shared/lib/workspace.ts'

export interface ServerProfile {
  birth_date: string
  chronotype: 'lark' | 'dove' | 'owl'
  timezone: string
}

type Account = { id: string; email: string }
type Session = { recovery?: 'checking' | 'unavailable' | 'invalid'; account: Account | null; expired: boolean; profile: ServerProfile | null }
const guest: Session = { account: null, expired: false, profile: null }
let snapshot = guest
let logoutId: string | undefined
let token: string | undefined
let deadline = 0
let timeout: number | undefined
let requests = new AbortController()
const listeners = new Set<() => void>()

function publish(next: Session) {
  snapshot = next
  listeners.forEach(listener => listener())
}

function clearCredentials() {
  forgetTab()
  token = undefined
  deadline = 0
  window.clearTimeout(timeout)
  requests.abort()
  requests = new AbortController()
}

function expire() {
  clearCredentials()
  if (snapshot.account) publish({ ...snapshot, expired: true })
  else {
    logoutId = undefined
    publish({ ...guest, recovery: 'invalid' })
  }
}

export function readSession() { return snapshot }

export function useSession() {
  return useSyncExternalStore(subscribe, readSession)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// Duplicated tabs may share a logout id. Independent logins never share it.
const exits = typeof window !== 'undefined' && typeof BroadcastChannel === 'function'
  ? new BroadcastChannel('ideal-day.logout') : null
if (exits) exits.onmessage = event => {
  if (logoutId && event.data === logoutId) leaveTab()
}

export function signOut() {
  const id = logoutId
  leaveTab()
  if (id) exits?.postMessage(id)
}

export function leaveTab() {
  logoutId = undefined
  clearCredentials()
  selectWorkspace(null)
  publish(guest)
}

export function register(email: string, password: string, signal: AbortSignal) {
  return apiRequest<Account>('/auth/register', { method: 'POST', body: { email, password }, signal })
}

async function confirmedProfile(access: string, signal: AbortSignal) {
  try {
    const data = await apiRequest<ServerProfile>('/profile', { token: access, signal })
    if (!data || typeof data.birth_date !== 'string' || !parseDate(data.birth_date)
      || !['lark', 'dove', 'owl'].includes(data.chronotype) || typeof data.timezone !== 'string' || !data.timezone) {
      throw new ApiError(0, 'UNAVAILABLE')
    }
    new Intl.DateTimeFormat('ru', { timeZone: data.timezone })
    return data
  } catch (error) {
    // ProfileDep resolves CurrentUser before the profile lookup. Generic
    // 404s (including proxy errors) cannot authenticate an account.
    if (error instanceof ApiError && error.status === 404 && error.code === 'PROFILE_NOT_FOUND') return null
    throw error
  }
}

function scheduleExpiry() {
  window.clearTimeout(timeout)
  const remaining = deadline - Date.now()
  if (remaining <= 0) expire()
  else timeout = window.setTimeout(scheduleExpiry, Math.min(remaining, 2_147_483_647))
}

function activate(record: TabSession, profile: ServerProfile | null) {
  const { id, expires } = claims(record.token)
  clearCredentials()
  token = record.token
  logoutId = record.logoutId
  deadline = expires
  rememberTab(record)
  selectWorkspace(id)
  publish({ account: { id, email: record.email }, expired: false, profile })
  scheduleExpiry()
}

export async function restoreSession() {
  if (snapshot.account || snapshot.recovery === 'checking') return
  const signal = requests.signal
  try {
    const record = storedTab()
    if (!record) { publish(guest); return }
    deadline = claims(record.token).expires
    scheduleExpiry()
    logoutId = record.logoutId
    publish({ ...guest, recovery: 'checking' })
    const profile = await confirmedProfile(record.token, signal)
    signal.throwIfAborted()
    activate(record, profile)
  } catch (error) {
    if (signal.aborted) return
    if ((error instanceof ApiError && error.status === 401) || (deadline && Date.now() >= deadline)) expire()
    else publish({ ...guest, recovery: 'unavailable' })
  }
}

export function startSession() {
  // A new top-level context with an opener may inherit a copy of the session.
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (window.opener && navigation?.type !== 'reload') {
    forgetTab()
    window.opener = null
  }
  void restoreSession()
  window.addEventListener('focus', checkDeadline)
  window.addEventListener('pageshow', checkDeadline)
}

function checkDeadline() {
  if (deadline && Date.now() >= deadline) expire()
}

export async function signIn(email: string, password: string, signal: AbortSignal, expectedId?: string) {
  const attempt = AbortSignal.any([requests.signal, signal])
  const { access_token } = await apiRequest<{ access_token: string }>('/auth/login', {
    method: 'POST', body: new URLSearchParams({ username: email, password }), signal: attempt,
  })
  if (typeof access_token !== 'string') throw new ApiError(401, 'UNAUTHORIZED')
  const { id } = claims(access_token)
  if (expectedId && expectedId !== id) throw new ApiError(401, 'INVALID_CREDENTIALS')
  const profile = await confirmedProfile(access_token, attempt)
  attempt.throwIfAborted()
  activate({ token: access_token, email, logoutId: crypto.randomUUID() }, profile)
  return profile
}

export async function updateServerProfile(body: ServerProfile) {
  if (!token || Date.now() >= deadline) {
    expire()
    throw new ApiError(401, 'UNAUTHORIZED')
  }
  const version = workspaceVersion()
  const signal = requests.signal
  try {
    const profile = await apiRequest<ServerProfile>('/profile', { method: 'PUT', body, token, signal })
    signal.throwIfAborted()
    requireWorkspace(version)
    publish({ ...snapshot, profile })
    return profile
  } catch (error) {
    if (!signal.aborted && error instanceof ApiError && error.status === 401) expire()
    throw error
  }
}
