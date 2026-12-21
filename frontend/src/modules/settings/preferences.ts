import { parseDate } from '../../shared/lib/calendar.ts'
import { planningModes } from '../planner/config.ts'
import type { PlanningMode, PreferredWindows } from '../planner/config.ts'
import { isTaskType } from '../tasks/model.ts'
import { isTime } from '../tasks/timeIntervals.ts'

export const chronotypes = {
  lark: { label: 'Жаворонок', focusWindow: '09:00–11:00', headline: 'в первой половине дня', description: 'Утро — привычное время для вашего старта.' },
  pigeon: { label: 'Голубь', focusWindow: '11:00–14:00', headline: 'в середине дня', description: 'Середина дня — привычное время для фокуса.' },
  owl: { label: 'Сова', focusWindow: '16:00–19:00', headline: 'во второй половине дня', description: 'Вторая половина дня — привычное время для фокуса.' },
} as const

export type Chronotype = keyof typeof chronotypes

export interface LocalProfile {
  name: string
  email: string
  birthDate: string
  chronotype: Chronotype
  wakeTime: string
  avatar: string | null
}

export interface LocalSettings {
  language: 'ru'
  taskReminders: boolean
  cycleTransitions: boolean
  weeklyEmail: boolean
  notificationDays?: NotificationDays
}

export type NotificationDays = 1 | 2 | 7 | 30
export interface PlanningHours { wakeTime: string; sleepTime: string }
export const defaultPlanning: PlanningHours = { wakeTime: '06:00', sleepTime: '23:00' }
export const notificationDays = [1, 2, 7, 30] as const

export function isPlanning(value: unknown): value is PlanningHours {
  if (!value || typeof value !== 'object') return false
  const { wakeTime, sleepTime } = value as Partial<PlanningHours>
  return isTime(wakeTime) && isTime(sleepTime) && wakeTime !== sleepTime
}

export interface PlannerPreferences {
  birthDate?: string
  chronotype?: Chronotype
  windows?: PreferredWindows
  transitionReserve?: boolean
  mode?: PlanningMode
}

export function isPlannerPreferences(value: unknown): value is PlannerPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { birthDate, chronotype, windows, transitionReserve, mode } = value as PlannerPreferences
  return (birthDate === undefined || typeof birthDate === 'string' && parseDate(birthDate) !== null)
    && (chronotype === undefined || Object.hasOwn(chronotypes, chronotype))
    && (mode === undefined || typeof mode === 'string' && Object.hasOwn(planningModes, mode))
    && (transitionReserve === undefined || typeof transitionReserve === 'boolean')
    && (windows === undefined || windows && typeof windows === 'object' && !Array.isArray(windows)
      && Object.entries(windows).every(([type, items]) => isTaskType(type) && Array.isArray(items)
        && items.length > 0 && items.every(item => item && isTime(item.start) && isTime(item.end) && item.start !== item.end)))
}

export interface SavedPreferences {
  profile?: LocalProfile
  guestProfile?: GuestFields
  settings?: LocalSettings
  timeZone?: string
  planning?: PlanningHours
  planner?: PlannerPreferences
}

export type ProfileFields = Omit<LocalProfile, 'chronotype'> & { chronotype: Chronotype | '' }
export type GuestFields = Partial<Omit<ProfileFields, 'wakeTime'>>

export const defaultTimeZone = 'Europe/Moscow'

export function localProfile(saved: SavedPreferences): ProfileFields {
  return {
    name: '', email: '', avatar: null, wakeTime: defaultPlanning.wakeTime,
    birthDate: saved.planner?.birthDate ?? '', chronotype: saved.planner?.chronotype ?? '',
    ...saved.profile, ...saved.guestProfile,
  }
}

export function isGuestProfile(value: unknown): value is GuestFields {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const fields = value as GuestFields
  if (Object.keys(fields).some(key => !['name', 'email', 'avatar', 'birthDate', 'chronotype'].includes(key))) return false
  return (fields.name === undefined || typeof fields.name === 'string')
    && (fields.email === undefined || fields.email === '' || validEmail(fields.email))
    && (fields.birthDate === undefined || fields.birthDate === '' || typeof fields.birthDate === 'string' && parseDate(fields.birthDate) !== null)
    && (fields.chronotype === undefined || fields.chronotype === '' || typeof fields.chronotype === 'string' && Object.hasOwn(chronotypes, fields.chronotype))
    && (fields.avatar === undefined || validAvatar(fields.avatar))
}

export const defaultSettings: LocalSettings = {
  language: 'ru',
  taskReminders: true,
  cycleTransitions: true,
  weeklyEmail: false,
}

export function browserTimeZone() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return zone && isTimeZone(zone) ? zone : undefined
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    new Intl.DateTimeFormat('ru-RU', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function validEmail(value: unknown) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+$/.test(value)
}

function validAvatar(value: unknown) {
  return value === null || (typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value))
}

export function isProfile(value: unknown): value is LocalProfile {
  if (!value || typeof value !== 'object') return false
  const profile = value as Partial<LocalProfile>
  return typeof profile.name === 'string' && Boolean(profile.name.trim())
    && validEmail(profile.email)
    && typeof profile.birthDate === 'string' && parseDate(profile.birthDate) !== null
    && typeof profile.chronotype === 'string' && Object.hasOwn(chronotypes, profile.chronotype)
    && isTime(profile.wakeTime)
    && validAvatar(profile.avatar)
}

export function isSettings(value: unknown): value is LocalSettings {
  if (!value || typeof value !== 'object') return false
  const settings = value as Partial<LocalSettings>
  return settings.language === 'ru' && typeof settings.taskReminders === 'boolean'
    && typeof settings.cycleTransitions === 'boolean' && typeof settings.weeklyEmail === 'boolean'
    && (settings.notificationDays === undefined || notificationDays.includes(settings.notificationDays))
}
