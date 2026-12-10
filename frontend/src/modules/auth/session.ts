import { useSyncExternalStore } from 'react'
import { ApiError, apiRequest } from '../../shared/api/client'
import { requireWorkspace, selectWorkspace, workspaceVersion } from '../../shared/lib/workspace'

export interface ServerProfile {
  birth_date: string
  chronotype: 'lark' | 'dove' | 'owl'
  timezone: string
}

type Account = { id: string; email: string }
type Session = { account: Account | null; expired: boolean; profile: ServerProfile | null }
const guest: Session = { account: null, expired: false, profile: null }
let snapshot = guest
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
  token = undefined
  deadline = 0
  window.clearTimeout(timeout)
  requests.abort()
  requests = new AbortController()
}

function expire() {
  clearCredentials()
  if (snapshot.account) publish({ ...snapshot, expired: true })
}

export function readSession() { return snapshot }

export function useSession() {
  return useSyncExternalStore(subscribe, readSession)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function signOut() {
  clearCredentials()
  selectWorkspace(null)
  publish(guest)
}

export function register(email: string, password: string, signal: AbortSignal) {
  return apiRequest<Account>('/auth/register', { method: 'POST', body: { email, password }, signal })
}

function claims(value: string) {
  const part = value.split('.')[1]
  const data = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: string; exp?: number }
  const { sub, exp } = data
  if (!sub || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(sub)
    || typeof exp !== 'number' || !Number.isFinite(exp) || exp * 1000 <= Date.now()) {
    throw new ApiError(401, 'UNAUTHORIZED')
  }
  return { id: sub, expires: exp * 1000 }
}

export async function signIn(email: string, password: string, signal: AbortSignal, expectedId?: string) {
  const { access_token } = await apiRequest<{ access_token: string }>('/auth/login', {
    method: 'POST', body: new URLSearchParams({ username: email, password }), signal,
  })
  const { id, expires } = claims(access_token)
  if (expectedId && expectedId !== id) throw new ApiError(401, 'INVALID_CREDENTIALS')
  const profile = await apiRequest<ServerProfile>('/profile', { token: access_token, signal }).catch(error => {
    if (error instanceof ApiError && error.code === 'PROFILE_NOT_FOUND') return null
    throw error
  })
  signal.throwIfAborted()
  clearCredentials()
  token = access_token
  deadline = expires
  selectWorkspace(id)
  publish({ account: { id, email }, expired: false, profile })
  timeout = window.setTimeout(expire, Math.max(0, deadline - Date.now()))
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
    requireWorkspace(version)
    publish({ ...snapshot, profile })
    return profile
  } catch (error) {
    if (!signal.aborted && error instanceof ApiError && error.status === 401) expire()
    throw error
  }
}
