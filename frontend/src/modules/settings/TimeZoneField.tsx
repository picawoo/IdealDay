import { useMemo } from 'react'
import { Select } from '../../shared/ui/pickers/Select'
import styles from './Preferences.module.css'
import { browserTimeZone, defaultTimeZone } from './preferences'

const cityNames: Record<string, string> = {
  'Europe/Moscow': 'Москва',
  'Europe/Kaliningrad': 'Калининград',
  'Europe/Samara': 'Самара',
  'Asia/Yekaterinburg': 'Екатеринбург',
  'Asia/Omsk': 'Омск',
  'Asia/Novosibirsk': 'Новосибирск',
  'Asia/Krasnoyarsk': 'Красноярск',
  'Asia/Irkutsk': 'Иркутск',
  'Asia/Yakutsk': 'Якутск',
  'Asia/Vladivostok': 'Владивосток',
  'Asia/Magadan': 'Магадан',
  'Asia/Kamchatka': 'Камчатка',
}

export function TimeZoneField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const local = browserTimeZone()
  const options = useMemo(() => {
    const zones = new Set([defaultTimeZone, ...Object.keys(cityNames), 'UTC', value, ...Intl.supportedValuesOf('timeZone')])
    if (local) zones.add(local)
    const now = new Date()
    return [...zones].map((zone) => {
      const parts = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(now)
      const offset = parts.find((part) => part.type === 'timeZoneName')?.value.replace('GMT', 'UTC') ?? ''
      const label = zone === 'UTC' ? 'UTC' : (cityNames[zone] ?? zone.replaceAll('_', ' ')) + ' · ' + offset
      return { value: zone, label }
    })
  }, [local, value])
  return <div className={styles.zoneControl}>
    <Select label="Часовой пояс" value={value} options={options} onChange={onChange} />
    <p className={styles.muted}>
      От часового пояса зависят расписание и напоминания. Время в задачах останется прежним.
      После выбора пояса сохраните изменения.
    </p>
    {local && <button className={styles.detect} type="button" onClick={() => onChange(local)}>
      <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 1v4m0 14v4M1 12h4m14 0h4" />
      </svg>
      Определить автоматически
    </button>}
  </div>
}
