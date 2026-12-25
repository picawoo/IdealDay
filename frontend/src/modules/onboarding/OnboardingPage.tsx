import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { paths } from '../../app/router/paths'
import { addDays, dateInTimeZone, timeInTimeZone } from '../../shared/lib/calendar'
import { usePendingAction } from '../../shared/lib/usePendingAction'
import { DatePicker } from '../../shared/ui/pickers/DatePicker'
import { Select } from '../../shared/ui/pickers/Select'
import { TimePicker } from '../../shared/ui/pickers/TimePicker'
import { PlannerPreferencesFields } from '../planner/PlannerPreferencesFields'
import { PlannerDialog } from '../planner/PlannerDialog'
import styles from '../planner/Planner.module.css'
import taskStyles from '../tasks/Tasks.module.css'
import { planningDate, planningInterval } from '../schedule/dayPlan'
import { chronotypes, isPlanning, isPlannerPreferences } from '../settings/preferences'
import type { Chronotype, PlannerPreferences } from '../settings/preferences'
import { preferencesRepository } from '../settings/preferencesRepository'
import { timeToMinute } from '../tasks/timeIntervals'
import { usePreferences } from '../settings/usePreferences'

const options = [
  { value: '', label: 'Не выбран' },
  ...(Object.keys(chronotypes) as Chronotype[]).map(value => ({ value, label: chronotypes[value].label })),
] as const

export function OnboardingPage() {
  const preferences = usePreferences()
  const { timeZone } = preferences
  const [birthDate, setBirthDate] = useState(preferences.birthDate ?? '')
  const [chronotype, setChronotype] = useState<Chronotype | ''>(preferences.chronotype ?? '')
  const [changes, setChanges] = useState<PlannerPreferences>()
  const planner = changes ?? preferences.planner ?? {}
  const [hours, setHours] = useState(preferences.planning)
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  const { pending, run } = usePendingAction()
  const navigate = useNavigate()
  const today = dateInTimeZone(new Date(), timeZone)

  function start() { void run(async () => {
    if (birthDate > today || !isPlanning(hours)) {
      setError('Проверьте дату и границы времени бодрствования.'); return
    }
    try {
      if (!isPlannerPreferences(planner)) { setError('Проверьте начало и окончание удобных интервалов.'); return }
      await preferencesRepository.savePlanner(hours, {
        ...changes,
        ...(preferences.isGuest && !preferences.birthDate && birthDate && { birthDate }),
        ...(preferences.isGuest && !preferences.chronotype && chronotype && { chronotype }),
      })
      const now = new Date()
      const civilDate = dateInTimeZone(now, timeZone)
      const time = timeInTimeZone(now, timeZone)
      const target = planningDate(civilDate, time, hours)
      const { end } = planningInterval(hours)
      const minute = timeToMinute(time) + (target === civilDate ? 0 : 1440)
      setDate(minute + 1 >= end ? addDays(target, 1) : target)
      setError('')
    } catch {
      setError('Не удалось сохранить параметры в этом браузере.')
    }
  }) }

  return <main className={styles.onboarding}>
    <h1>Первый план дня</h1>
    <p>Настройте период бодрствования, затем добавьте задачи. Параметры сохраняются в этом браузере.</p>
    <form className={styles.body} inert={pending} onSubmit={event => { event.preventDefault(); start() }}>
      {preferences.isGuest && <p>Дата рождения и хронотип необязательны. Можно начать с часов бодрствования.</p>}
      {preferences.isGuest && (!preferences.birthDate || !preferences.chronotype) && <div className={styles.onboardingFields}>
        {!preferences.birthDate && <DatePicker timeZone={timeZone} label="Дата рождения" value={birthDate || today} displayValue={birthDate ? undefined : 'Выберите дату рождения'} maxDate={today} onChange={setBirthDate} />}
        {!preferences.chronotype && <Select label="Хронотип" value={chronotype} options={options} onChange={setChronotype} />}
      </div>}
      <div className={styles.onboardingFields}>
        <TimePicker label="Время пробуждения" value={hours.wakeTime} onChange={wakeTime => setHours({ ...hours, wakeTime })} />
        <TimePicker label="Время отхода ко сну" value={hours.sleepTime} onChange={sleepTime => setHours({ ...hours, sleepTime })} />
      </div>
      <details>
        <summary className={styles.optionsToggle}>Стиль и удобное время для задач</summary>
        <PlannerPreferencesFields hasBirthDate={!!birthDate} hasChronotype={!!chronotype} value={planner} onChange={setChanges} />
      </details>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <button className={taskStyles.primary + ' ' + styles.primary} type="submit" disabled={pending}>Сохранить параметры и добавить задачи</button>
        <Link className={taskStyles.button} to={paths.dashboard}>Пропустить</Link>
      </div>
    </form>
    {date && <PlannerDialog date={date} onClose={() => setDate('')} onApplied={() => navigate(paths.schedule + '?date=' + date)} />}
  </main>
}
