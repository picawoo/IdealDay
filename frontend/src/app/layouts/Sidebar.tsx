import { useLayoutEffect, useRef, useState } from 'react'
import { useSession } from '../../modules/auth/session'
import { Link, NavLink, useLocation } from 'react-router'
import { NotificationBell } from '../../modules/notifications/NotificationBell'
import { ChronotypeIcon } from '../../modules/profile/ChronotypeIcon'
import calendarIcon from '../../assets/icons/calendar.svg'
import chartIcon from '../../assets/icons/chart.svg'
import homeIcon from '../../assets/icons/home.svg'
import settingsIcon from '../../assets/icons/settings.svg'
import sunIcon from '../../assets/icons/sun.svg'
import tasksIcon from '../../assets/icons/tasks.svg'
import userIcon from '../../assets/icons/user.svg'
import waveIcon from '../../assets/icons/wave.svg'
import { ProfileAvatar } from '../../modules/profile/ProfileAvatar'
import { usePreferences } from '../../modules/settings/usePreferences'
import { parseDate } from '../../shared/lib/calendar'
import { paths } from '../router/paths'
import styles from './Sidebar.module.css'

const items = [
  { label: 'Главная', to: paths.dashboard, icon: homeIcon },
  { label: 'Мои задачи', to: paths.tasks, icon: tasksIcon },
  { label: 'Расписание', to: paths.schedule, icon: calendarIcon },
  { label: 'Биоритмы', to: paths.biorhythms, icon: waveIcon },
  { label: 'Аналитика', to: paths.analytics, icon: chartIcon },
  { label: 'Профиль', to: paths.profile, icon: userIcon },
  { label: 'Настройки', to: paths.settings, icon: settingsIcon },
] as const

const chronotypeCards = {
  lark: 'Вам может быть удобнее начинать день раньше и выполнять важные дела в первой половине дня.',
  pigeon: 'Вам может подходить равномерное распределение дел в течение дня с регулярными паузами.',
  owl: 'Вам может быть комфортнее начинать день позже и заниматься важными делами ближе к вечеру.',
}

export function Sidebar() {
  const [openedFor, setOpenedFor] = useState<string>()
  const drawer = useRef<HTMLDialogElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const session = useSession()
  const { pathname, search } = useLocation()
  const { profile, rhythm, chronotype, profileLabel } = usePreferences()
  const isRhythmPage = pathname === paths.dashboard || pathname === paths.biorhythms
  const isSchedulePage = pathname === paths.schedule
  const showAccount = pathname !== paths.login && pathname !== paths.register
  const date = isRhythmPage || isSchedulePage ? parseDate(new URLSearchParams(search).get('date')) : null

  const card = chronotype && chronotypeCards[chronotype]
  const current = pathname + search
  const opened = openedFor === current
  useLayoutEffect(() => {
    const panel = drawer.current
    if (!opened || !panel) return
    const root = document.documentElement
    const overflow = root.style.overflow
    const target = toggle.current
    const narrow = window.matchMedia('(max-width: 1100px)')
    const closeOnResize = () => { if (!narrow.matches) setOpenedFor(undefined) }
    panel.showModal()
    root.style.overflow = 'hidden'
    narrow.addEventListener('change', closeOnResize)
    return () => {
      panel.close()
      root.style.overflow = overflow
      narrow.removeEventListener('change', closeOnResize)
      if (target?.getClientRects().length) target.focus({ preventScroll: true })
    }
  }, [opened])

  function rhythmLink(path: string) {
    return date && (path === paths.dashboard || path === paths.biorhythms || path === paths.schedule) ? path + '?date=' + date : path
  }

  function navigation() {
    return <nav aria-label="Основная навигация"><ul className={styles.navList}>
      {items.map(({ label, to, icon }) => <li key={to}>
        <NavLink className={styles.navLink} to={rhythmLink(to)} onClick={() => setOpenedFor(undefined)}>
          <span aria-hidden="true" className={styles.navIcon} style={{ maskImage: `url("${icon}")` }} />{label}
        </NavLink>
      </li>)}
    </ul></nav>
  }
  const accountPanel = showAccount && <div className={styles.accountPanel}>
    <Link className={styles.account} to={paths.profile} title="Открыть профиль" onClick={() => setOpenedFor(undefined)}>
      <ProfileAvatar src={profile.avatar} />
      <span className={styles.accountText}>
        <strong>{profile.name || profile.email || 'Гость'}</strong>
        <small>{session.account ? 'Личный профиль' : profileLabel}</small>
      </span>
    </Link>
    {session.account ? <span className={styles.signedIn}>
      {!session.expired && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" />
      </svg>}
      {session.expired ? 'Требуется повторный вход' : 'Вход выполнен'}
    </span> : <Link className={styles.login} to={paths.login} onClick={() => setOpenedFor(undefined)}>Войти в аккаунт</Link>}
  </div>

  return (
    <aside className={styles.sidebar}>
      <Link className={styles.brand} to={rhythmLink(paths.dashboard)}>
        <img src={sunIcon} alt="" width="28" height="28" />
        <span>Идеальный<br /> День</span>
      </Link>

      <div className={styles.mobileActions}>
        <NotificationBell className={styles.mobileBell} />
        <button ref={toggle} className={styles.menu} type="button" aria-expanded={opened} aria-controls="mobile-navigation"
          aria-haspopup="dialog" onClick={() => setOpenedFor(current)}>Меню</button>
      </div>
      <div className={styles.content}>
      <span className={styles.caption}>Личный ритм</span>
      {navigation()}

      {chronotype && rhythm && showAccount && <section className={styles.chronotype} data-chronotype={chronotype} aria-label="Хронотип">
        <strong><ChronotypeIcon chronotype={chronotype} />{rhythm.label}</strong>
        <p>{card}</p>
        <Link to={paths.profile}>Изменить хронотип</Link>
      </section>}
      {accountPanel}
      </div>
      <dialog ref={drawer} id="mobile-navigation" className={styles.drawer} aria-labelledby="mobile-navigation-title"
        onCancel={event => { event.preventDefault(); setOpenedFor(undefined) }}
        onClick={event => { if (event.target === event.currentTarget) setOpenedFor(undefined) }}>
        <div className={styles.drawerContent}>
          <div className={styles.drawerHeader}>
            <strong id="mobile-navigation-title">Меню</strong>
            <button type="button" className={styles.menu} onClick={() => setOpenedFor(undefined)}>Закрыть меню</button>
          </div>
          {navigation()}
          {accountPanel}
        </div>
      </dialog>
    </aside>
  )
}
