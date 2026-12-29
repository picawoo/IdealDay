import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { profileSaveError } from '../../shared/api/client'
import { requireWorkspace, workspaceVersion } from '../../shared/lib/workspace'
import { FormError, PendingButton } from '../../shared/ui/feedback/Feedback'
import { signOut, updateServerProfile, useSession } from '../auth/session'
import { useInstallPrompt } from '../../app/pwa/installPrompt'
import { usePendingAction } from '../../shared/lib/usePendingAction'
import { useUnsavedChanges } from '../../app/pwa/unsavedChanges'
import { paths } from '../../app/router/paths'
import { TimePicker } from '../../shared/ui/pickers/TimePicker'
import { Select } from '../../shared/ui/pickers/Select'
import { RhythmHeader } from '../biorhythms/RhythmControls'
import { SystemNotificationSetting } from '../notifications/SystemNotificationSetting'
import { durationLabel, planningInterval } from '../schedule/dayPlan'
import { exportPreferences } from './exportPreferences'
import { preferencesRepository } from './preferencesRepository'
import { SaveConfirmation } from './SaveConfirmation'
import { TimeZoneField } from './TimeZoneField'
import { usePreferences } from './usePreferences'
import { isPlannerPreferences, isPlanning, notificationDays } from './preferences'
import type { LocalSettings, NotificationDays } from './preferences'
import { PlannerPreferencesFields } from '../planner/PlannerPreferencesFields'
import type { PlannerPreferences } from './preferences'
import { ProfileAvatar } from '../profile/ProfileAvatar'
import styles from './Preferences.module.css'

const notifications = [
  { key: 'taskReminders', title: 'Напоминать о задачах', description: 'За 15 минут до начала' },
  { key: 'cycleTransitions', title: 'Переходы циклов', description: 'Нейтральное напоминание без тревожных формулировок' },
  { key: 'weeklyEmail', title: 'Еженедельное письмо', description: 'Предпочтение хранится в этом браузере. Отправка еженедельного письма пока недоступна.' },
] as const

export function SettingsPage() {
  const session = useSession()
  const navigate = useNavigate()
  const install = useInstallPrompt()
  const { profile, settings, timeZone, planning, planner, chronotype, birthDate } = usePreferences()
  const [plannerChanges, setPlannerChanges] = useState<PlannerPreferences>()
  const { pending, run } = usePendingAction()
  const [wakeTime, setWakeTime] = useState<string>()
  const [sleepTime, setSleepTime] = useState<string>()
  const [changes, setChanges] = useState<Partial<LocalSettings>>({})
  const [zone, setZone] = useState<string>()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [exportError, setExportError] = useState('')
  const values = { ...settings, ...changes }
  const selectedTimeZone = zone ?? timeZone
  const hours = { wakeTime: wakeTime ?? planning.wakeTime, sleepTime: sleepTime ?? planning.sleepTime }
  const range = planningInterval(hours)
  const keepDays = values.notificationDays ?? 2
  useUnsavedChanges(!!plannerChanges || selectedTimeZone !== timeZone || notifications.some(({ key }) => values[key] !== settings[key])
    || keepDays !== (settings.notificationDays ?? 2) || hours.wakeTime !== planning.wakeTime || hours.sleepTime !== planning.sleepTime)

  function save() { void run(async () => {
    if (!isPlanning(hours)) { setError('Время пробуждения и отхода ко сну должно различаться.'); return }
    try {
      if (plannerChanges && !isPlannerPreferences(plannerChanges)) { setError('Укажите разные границы для предпочтительных окон.'); return }
      const version = workspaceVersion()
      if (session.account && selectedTimeZone !== timeZone) {
        if (!session.profile) { setError('Сначала заполните дату рождения в профиле.'); return }
        await updateServerProfile({ ...session.profile, timezone: selectedTimeZone })
      }
      requireWorkspace(version)
      await preferencesRepository.saveSettings({ ...values, notificationDays: keepDays }, selectedTimeZone, hours, plannerChanges)
      setPlannerChanges(undefined)
      setChanges({})
      setZone(undefined)
      setWakeTime(undefined)
      setSleepTime(undefined)
      setError('')
      setSaved(true)
    } catch (failure) {
      setError(profileSaveError(failure))
    }
  }) }

  function download() {
    try {
      exportPreferences()
      setExportError('')
    } catch {
      setExportError('Не удалось прочитать локальные данные для выгрузки.')
    }
  }

  return (
    <div className={styles.page}>
      <RhythmHeader title="Настройки" subtitle="Уведомления, приватность и аккаунт" backTo={paths.dashboard} />
      <div className={styles.columns}>
        <form className={`${styles.panel} ${styles.settingsPanel}`} inert={pending} onSubmit={(event) => { event.preventDefault(); save() }}>
          <h2>Уведомления</h2>
          {notifications.map(({ key, title, description }) => (
            <label key={key} className={styles.notification}>
              <strong id={key}>{title}</strong>
              <span id={key + '-description'} className={styles.muted}>{description}</span>
              <span className={styles.switch}>
                <input type="checkbox" role="switch" checked={values[key]} aria-labelledby={key} aria-describedby={key + '-description'}
                  onChange={(event) => { const checked = event.currentTarget.checked; setChanges((previous) => ({ ...previous, [key]: checked })) }} />
                <span aria-hidden="true" className={styles.track} />
              </span>
            </label>
          ))}
          <Select label="Хранить историю уведомлений" value={String(keepDays)}
            options={notificationDays.map(day => ({ value: String(day), label: `${day} ${day === 1 ? 'день' : day === 2 ? 'дня' : 'дней'}` }))}
            onChange={value => setChanges(previous => ({ ...previous, notificationDays: Number(value) as NotificationDays }))} />
          <section className={styles.account}>
            <h3>Настройки планирования</h3>
            <div className={styles.fields}>
              <TimePicker label="Время пробуждения" value={hours.wakeTime} onChange={setWakeTime} />
              <TimePicker label="Время отхода ко сну" value={hours.sleepTime} onChange={setSleepTime} />
            </div>
            <p className={styles.muted}>Время для планирования: {isPlanning(hours) ? durationLabel(range.end - range.start) : '—'}{range.end >= 1440 && isPlanning(hours) ? ' · до следующего дня' : ''}. Эти настройки задают основной диапазон расписания.</p>
          </section>
          <PlannerPreferencesFields hasBirthDate={!!birthDate} hasChronotype={!!chronotype} value={plannerChanges ?? planner ?? {}} onChange={setPlannerChanges} />
          <div className={styles.timeZone}>
            <TimeZoneField value={selectedTimeZone} onChange={setZone} />
          </div>
          <FormError>{error}</FormError>
          <PendingButton className={styles.save} type="submit" pending={pending} pendingText="Сохраняем настройки…">Сохранить настройки</PendingButton>
        </form>
        <section className={styles.accountCard} inert={pending} aria-label="Аккаунт">
          <h2>Аккаунт</h2>
          <div className={styles.owner}>
            <ProfileAvatar src={profile.avatar} />
            <div>
              <strong>{profile.name || session.account?.email || 'Гость'}</strong>
              {session.account && profile.name && <p className={styles.muted}>{session.account.email}</p>}
              {!session.account && <p className={styles.muted}>Войдите в аккаунт, чтобы открыть личный профиль.</p>}
            </div>
            {session.account && !session.expired && <svg viewBox="0 0 24 24" aria-label="Вход выполнен" role="img">
              <circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" />
            </svg>}
          </div>
          {session.account ? <>
            <div className={styles.accountRow}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="16" cy="8" r="5" /><path d="m12 12-9 9v-4l2-2h3v-3h2l2-2" /></svg>
              <span>Изменить пароль<small>Сервис пока не поддерживает это действие</small></span>
              <LockIcon />
            </div>
            <button type="button" className={styles.accountRow} onClick={() => {
              if (!window.confirm('Выйти из аккаунта? Несохранённые изменения будут сброшены.')) return
              signOut()
              navigate(paths.dashboard, { replace: true })
            }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5" /></svg>
              <span>Выйти из аккаунта<small>Локальные данные сохранятся в этом браузере</small></span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <div className={styles.accountRow}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7" /></svg>
              <span>Удалить аккаунт<small>Сервис пока не поддерживает это действие</small></span>
              <LockIcon />
            </div>
          </> : <Link className={styles.primary} to={paths.login}>Войти в аккаунт</Link>}
        </section>
        <aside className={styles.aside}>
          <h2>Ваши данные —<br />под вашим контролем</h2>
          <p>Дата рождения используется в формуле циклов. Хронотип — для удобных временных окон.</p>
          <button className={styles.primary} type="button" onClick={download}>Выгрузить мои данные</button>
          {exportError && <p className={styles.error} role="alert">{exportError}</p>}
          <Link className={styles.button} to={paths.profile}>Открыть профиль →</Link>
          <SystemNotificationSetting buttonClassName={styles.secondary} />
          {install && <button className={styles.button} type="button" onClick={() => void install()}>Установить приложение</button>}
          <p className={styles.footnote}>Задачи, настройки планирования и история напоминаний хранятся в этом браузере.</p>
        </aside>
      </div>
      {saved && <SaveConfirmation title="Настройки сохранены" onClose={() => setSaved(false)} />}
    </div>
  )
}

function LockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
  </svg>
}
