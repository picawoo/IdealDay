import { readSession, useSession } from '../auth/session'
import { useSyncExternalStore } from 'react'
import { chronotypes, defaultPlanning, localProfile, defaultSettings, defaultTimeZone } from './preferences'
import type { SavedPreferences } from './preferences'
import { preferencesRepository } from './preferencesRepository'

export function resolvePreferences(saved: SavedPreferences, { account, profile: remote } = readSession()) {
  const profile = localProfile(saved)
  if (account) {
    profile.email = account.email
    if (remote) {
      profile.birthDate = remote.birth_date
      profile.chronotype = remote.chronotype === 'dove' ? 'pigeon' : remote.chronotype
    }
  }
  const wakeTime = profile.wakeTime
  const chronotype = profile.chronotype || undefined
  return {
    profile, birthDate: profile.birthDate || undefined, chronotype, planner: saved.planner,
    settings: saved.settings ?? defaultSettings,
    timeZone: remote?.timezone ?? saved.timeZone ?? defaultTimeZone,
    planning: saved.planning ?? { wakeTime, sleepTime: wakeTime === defaultPlanning.sleepTime ? '06:00' : defaultPlanning.sleepTime },
    isGuest: !account,
    profileLabel: account ? 'Вы вошли в аккаунт' : 'Гостевой профиль',
    firstName: profile.name.trim().split(/\s+/)[0],
    rhythm: chronotype && chronotypes[chronotype],
  }
}

export function usePreferences() {
  const saved = useSyncExternalStore(preferencesRepository.subscribe, preferencesRepository.read)
  return resolvePreferences(saved, useSession())
}
