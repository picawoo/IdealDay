import { readSession, useSession } from '../auth/session'
import { useSyncExternalStore } from 'react'
import { chronotypes, defaultPlanning, defaultProfile, defaultSettings, defaultTimeZone } from './preferences'
import type { SavedPreferences } from './preferences'
import { preferencesRepository } from './preferencesRepository'

function resolveLocalPreferences(saved: SavedPreferences) {
  const birthDate = saved.profile?.birthDate ?? saved.planner?.birthDate
  const chronotype = saved.profile?.chronotype ?? saved.planner?.chronotype ?? defaultProfile.chronotype
  const profile = saved.profile ?? (birthDate ? { ...defaultProfile, name: '', email: '', birthDate, chronotype } : defaultProfile)
  const wakeTime = saved.profile?.wakeTime ?? defaultPlanning.wakeTime
  return {
    profile, birthDate, chronotype, planner: saved.planner,
    settings: saved.settings ?? defaultSettings,
    timeZone: saved.timeZone ?? defaultTimeZone,
    planning: saved.planning ?? { wakeTime, sleepTime: wakeTime === defaultPlanning.sleepTime ? '06:00' : defaultPlanning.sleepTime },
    isDemo: saved.profile === undefined,
    isLocalSetup: !saved.profile && !!birthDate,
    firstName: saved.profile || !birthDate ? profile.name.trim().split(/\s+/)[0] : '',
    rhythm: chronotypes[profile.chronotype],
  }
}

export function resolvePreferences(saved: SavedPreferences, { account, profile: remote } = readSession()) {
  if (!account || !remote) return resolveLocalPreferences(saved)
  return resolveLocalPreferences({ ...saved, timeZone: remote.timezone, profile: {
    ...defaultProfile, name: 'Мой профиль', ...saved.profile, email: account.email,
    birthDate: remote.birth_date, chronotype: remote.chronotype === 'dove' ? 'pigeon' : remote.chronotype,
  } })
}

export function usePreferences() {
  const saved = useSyncExternalStore(preferencesRepository.subscribe, preferencesRepository.read)
  return resolvePreferences(saved, useSession())
}
