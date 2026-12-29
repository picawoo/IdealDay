import { profileSaveError } from '../../shared/api/client'
import { workspaceVersion, requireWorkspace } from '../../shared/lib/workspace'
import { FormError, PendingButton } from '../../shared/ui/feedback/Feedback'
import { updateServerProfile, useSession } from '../auth/session'
import { useRef, useState } from 'react'
import { usePendingAction } from '../../shared/lib/usePendingAction'
import { useUnsavedChanges } from '../../app/pwa/unsavedChanges'
import { paths } from '../../app/router/paths'
import { dateInTimeZone, formatDate } from '../../shared/lib/calendar'
import { DatePicker } from '../../shared/ui/pickers/DatePicker'
import { Select } from '../../shared/ui/pickers/Select'
import { cycles } from '../biorhythms/model'
import { RhythmHeader } from '../biorhythms/RhythmControls'
import { chronotypes, isGuestProfile, isProfile } from '../settings/preferences'
import type { Chronotype, ProfileFields } from '../settings/preferences'
import { preferencesRepository } from '../settings/preferencesRepository'
import { TimeZoneField } from '../settings/TimeZoneField'
import { SaveConfirmation } from '../settings/SaveConfirmation'
import { usePreferences } from '../settings/usePreferences'
import { ChronotypeIcon } from './ChronotypeIcon'
import { ProfileAvatar } from './ProfileAvatar'
import styles from '../settings/Preferences.module.css'

const chronotypeOptions = [
  { value: '', label: 'Не выбран' },
  ...(Object.keys(chronotypes) as Chronotype[]).map(value => ({ value, label: chronotypes[value].label })),
] as const

function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid photo'))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function ProfilePage() {
  const { profile, timeZone, profileLabel } = usePreferences()
  const session = useSession()
  const { pending, run } = usePendingAction()
  const [changes, setChanges] = useState<Partial<ProfileFields>>({})
  const [zone, setZone] = useState<string>()
  const selectedZone = zone ?? timeZone
  const [reading, setReading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const values = { ...profile, ...changes }
  const rhythm = values.chronotype && chronotypes[values.chronotype]
  useUnsavedChanges(reading || pending || selectedZone !== timeZone || (Object.keys(changes) as Array<keyof ProfileFields>)
    .some((key) => values[key] !== profile[key]))

  function change<K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) {
    setChanges((previous) => ({ ...previous, [key]: value }))
  }

  async function choosePhoto(photo: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 1024 * 1024) {
      setPhotoError('Выберите изображение PNG, JPEG или WebP до 1 МБ.')
      return
    }
    setReading(true)
    setPhotoError('')
    try {
      const avatar = await readPhoto(photo)
      const image = new Image()
      image.src = avatar
      await image.decode()
      change('avatar', avatar)
    } catch {
      setPhotoError('Не удалось открыть это изображение.')
    } finally {
      setReading(false)
    }
  }

  function reset() {
    setChanges({})
    setZone(undefined)
    setError('')
    setPhotoError('')
  }

  function save() { void run(async () => {
    const next = { ...values, name: values.name.trim(), email: values.email.trim() }
    if (!session.account && !isGuestProfile(changes)) {
      setError('Проверьте введённые данные.')
      return
    }
    if (next.birthDate > dateInTimeZone(new Date(), selectedZone)) {
      setError('Дата рождения не может быть в будущем.')
      return
    }
    try {
      const version = workspaceVersion()
      if (!session.account) {
        const fields = { ...changes }
        if (fields.name !== undefined) fields.name = next.name
        if (fields.email !== undefined) fields.email = next.email
        await preferencesRepository.saveGuestProfile(fields, selectedZone !== timeZone ? selectedZone : undefined)
      } else {
        if (!isProfile(next)) { setError('Укажите имя, дату рождения и хронотип.'); return }
        if (!session.profile || next.birthDate !== profile.birthDate || next.chronotype !== profile.chronotype || selectedZone !== timeZone) {
          if (next.birthDate < '1900-01-01') { setError('Введите дату рождения начиная с 1900 года.'); return }
          await updateServerProfile({ birth_date: next.birthDate, chronotype: next.chronotype === 'pigeon' ? 'dove' : next.chronotype, timezone: selectedZone })
        }
        requireWorkspace(version)
        await preferencesRepository.saveProfile(next)
      }
      reset()
      setSaved(true)
    } catch (failure) {
      setError(profileSaveError(failure))
    }
  }) }

  return (
    <div className={styles.page}>
      <RhythmHeader title="Мой профиль" subtitle="Ваши данные и персональные предпочтения" backTo={paths.dashboard} />
      <div className={styles.columns}>
        <form className={styles.panel} inert={pending} onSubmit={(event) => { event.preventDefault(); save() }}>
          <div className={styles.identity}>
            <ProfileAvatar src={values.avatar} large />
            <div>
              <h2>{values.name.trim() || (session.account ? 'Мой профиль' : 'Гость')}</h2>
              <p className={styles.muted}>{profileLabel}</p>
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => {
                const photo = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (photo) void choosePhoto(photo)
              }} />
              <button className={styles.photoButton} type="button" disabled={reading} onClick={() => file.current?.click()}>
                {reading ? 'Открываем фото…' : 'Изменить фото'}
              </button>
            </div>
          </div>
          {photoError && <p className={styles.error} role="alert">{photoError}</p>}
          <h3>Личные данные</h3>
          <label className={styles.field}>Имя и фамилия
            <input value={values.name} autoComplete="name" required={!!session.account} onChange={(event) => change('name', event.currentTarget.value)} />
          </label>
          <label className={styles.field}>Email
            <input readOnly={!!session.account} type="email" value={values.email} autoComplete="email" required={!!session.account} onChange={(event) => change('email', event.currentTarget.value)} />
          </label>
          <div className={styles.fields}>
            <DatePicker timeZone={selectedZone} label="Дата рождения" value={values.birthDate || dateInTimeZone(new Date(), selectedZone)} displayValue={values.birthDate ? formatDate(values.birthDate, { dateStyle: 'short' }) : 'Выберите дату рождения'}
              maxDate={dateInTimeZone(new Date(), selectedZone)}
              onChange={(value) => change('birthDate', value)} />
            <Select label="Хронотип" value={values.chronotype} options={session.account && values.chronotype ? chronotypeOptions.slice(1) : chronotypeOptions} onChange={(value) => change('chronotype', value)} />
          </div>
          <TimeZoneField value={selectedZone} onChange={setZone} />
          <div className={styles.hint}>
            <strong>Изменили дату рождения или хронотип?</strong>
            <p>После сохранения рекомендации будут пересчитаны.<br />Уже запланированные задачи сохранят свои дату и время.</p>
          </div>
          <FormError>{error}</FormError>
          <div className={styles.profileActions}>
            <button className={styles.button} type="button" disabled={reading} onClick={reset}>Отменить изменения</button>
            <PendingButton className={styles.primary} type="submit" disabled={reading} pending={pending} pendingText="Сохраняем профиль…">Сохранить изменения</PendingButton>
          </div>
        </form>
        <aside className={styles.aside}>
          <h2>Ваш ритм</h2>
          {values.chronotype && rhythm ? <>
            <span className={styles.badge}><ChronotypeIcon chronotype={values.chronotype} />{rhythm.label}</span>
            <p>{rhythm.description}</p>
              <div className={styles.focus}><span>Окно фокуса</span><strong>{rhythm.focusWindow}</strong></div>
          </> : <p>Хронотип не выбран. Выберите его, чтобы увидеть удобные часы для важных дел.</p>}
          {cycles.map((cycle) => (
            <div className={styles.cycle} key={cycle.id} data-cycle={cycle.id}>
              <span>{cycle.label}</span><strong>{cycle.period} {cycle.period === 28 ? 'дней' : 'дня'}</strong>
            </div>
          ))}
          <div className={styles.hint}>
            <strong>Вы управляете данными</strong>
            <p>Дата рождения используется для формулы циклов. Выгрузить сохранённые данные можно в настройках.</p>
          </div>
        </aside>
      </div>
      {saved && <SaveConfirmation title="Профиль сохранён" onClose={() => setSaved(false)} />}
    </div>
  )
}
