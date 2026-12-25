import { workspaceKey, workspaceVersion } from '../../shared/lib/workspace.ts'
import { withStorageLock } from '../../shared/lib/storageLock.ts'
import { browserTimeZone, isGuestProfile, isPlannerPreferences, isPlanning, isProfile, isSettings, isTimeZone } from './preferences.ts'
import type { GuestFields, LocalProfile, LocalSettings, PlannerPreferences, PlanningHours, SavedPreferences } from './preferences.ts'

export const preferencesStorageLock = 'ideal-day.preferences.v1'
// Older PWA clients rebuild the v1 document from known keys on every settings save.
const guestKey = 'ideal-day.guest-profile.v1'
const listeners = new Set<() => void>()
const empty: SavedPreferences = {}
let cachedRaw: string | null = null
let cachedGuest: string | null = null
let snapshot = empty
let version = workspaceVersion()

function readBase(raw = window.localStorage.getItem(workspaceKey(preferencesStorageLock))): SavedPreferences {
  if (raw === null) return empty
  const data: unknown = JSON.parse(raw)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid preferences')
  const record = data as Record<string, unknown>
  const { profile, settings, timeZone, planning, planner } = record
  if (profile !== undefined && !isProfile(profile)
    || settings !== undefined && !isSettings(settings)
    || timeZone !== undefined && !isTimeZone(timeZone)
    || planning !== undefined && !isPlanning(planning)
    || planner !== undefined && !isPlannerPreferences(planner)) throw new Error('Invalid preferences')
  return { profile, settings, timeZone, planning, planner } as SavedPreferences
}

function readGuestRaw() {
  return workspaceKey(guestKey) === guestKey ? window.localStorage.getItem(guestKey) : null
}

function readSaved(raw = window.localStorage.getItem(workspaceKey(preferencesStorageLock)), guest = readGuestRaw()): SavedPreferences {
  const saved = readBase(raw)
  if (guest === null) return saved
  const guestProfile: unknown = JSON.parse(guest)
  if (!isGuestProfile(guestProfile)) throw new Error('Invalid guest profile')
  return { ...saved, guestProfile }
}

function read(): SavedPreferences {
  if (version !== workspaceVersion()) {
    version = workspaceVersion()
    snapshot = empty
    cachedRaw = null
    cachedGuest = null
  }
  try {
    const raw = window.localStorage.getItem(workspaceKey(preferencesStorageLock))
    const guest = readGuestRaw()
    if (raw !== cachedRaw || guest !== cachedGuest) {
      // A damaged extension must not hide valid v1 data on a cold start.
      try {
        snapshot = readSaved(raw, guest)
      } catch (failure) {
        if (guest === null || cachedGuest !== null) throw failure
        snapshot = readBase(raw)
        return snapshot
      }
      cachedGuest = guest
      cachedRaw = raw
    }
  } catch {
    // Keep the last valid snapshot. A failed read must not replace saved data.
  }
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  function onStorage(event: StorageEvent) {
    if (event.key === workspaceKey(preferencesStorageLock) || event.key === workspaceKey(guestKey) || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function refresh() {
  read()
  listeners.forEach(listener => listener())
}

function save(patch: SavedPreferences) {
  const next = { ...readBase(), ...patch }
  window.localStorage.setItem(workspaceKey(preferencesStorageLock), JSON.stringify(next))
  refresh()
}

export const preferencesRepository = {
  read,
  readSaved,
  subscribe,
  initializeGuestTimeZone() {
    if (workspaceKey(guestKey) !== guestKey) return
    return withStorageLock(preferencesStorageLock, () => {
      // Keep the original fallback for existing schedules without an explicit zone.
      const storage = window.localStorage
      if ([guestKey, preferencesStorageLock, 'ideal-day.tasks.v1', 'ideal-day.schedule.v2']
        .some(key => storage.getItem(key) !== null)) return
      const timeZone = browserTimeZone()
      if (timeZone) save({ timeZone })
    })
  },
  saveGuestProfile(changes: GuestFields, timeZone?: string) {
    if (timeZone !== undefined && !isTimeZone(timeZone)) throw new Error('Invalid time zone')
    if (!isGuestProfile(changes) || workspaceKey(guestKey) !== guestKey) throw new Error('Invalid guest profile')
    return withStorageLock(preferencesStorageLock, () => {
      const current = readSaved()
      if (Object.keys(changes).length) {
        window.localStorage.setItem(guestKey, JSON.stringify({ ...current.guestProfile, ...changes }))
      }
      if (timeZone !== undefined) save({ timeZone })
      else refresh()
    })
  },
  saveProfile(profile: LocalProfile) {
    if (!isProfile(profile)) throw new Error('Invalid profile')
    return withStorageLock(preferencesStorageLock, () => save({ profile }))
  },
  saveSettings(settings: LocalSettings, timeZone: string, planning: PlanningHours, planner?: PlannerPreferences) {
    if (!isSettings(settings) || !isTimeZone(timeZone) || !isPlanning(planning)) throw new Error('Invalid settings')
    if (planner !== undefined && !isPlannerPreferences(planner)) throw new Error('Invalid planner preferences')
    return withStorageLock(preferencesStorageLock, () => save({ settings, timeZone, planning, ...(planner && { planner }) }))
  },
  savePlanner(planning: PlanningHours, planner: PlannerPreferences) {
    if (!isPlanning(planning) || !isPlannerPreferences(planner)) throw new Error('Invalid planner preferences')
    return withStorageLock(preferencesStorageLock, () => save({ planning, planner: { ...readBase().planner, ...planner } }))
  },
}
