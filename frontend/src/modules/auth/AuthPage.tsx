import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useUnsavedChanges } from '../../app/pwa/unsavedChanges'
import { paths } from '../../app/router/paths'
import { apiMessage } from '../../shared/api/client'
import { usePendingAction } from '../../shared/lib/usePendingAction'
import { FormError, PendingButton } from '../../shared/ui/feedback/Feedback'
import { RhythmHeader } from '../biorhythms/RhythmControls'
import { register, signIn, useSession } from './session'
import { PasswordField } from './PasswordField'
import styles from './Auth.module.css'

export function AuthPage({ registration = false }: { registration?: boolean }) {
  const navigate = useNavigate()
  const session = useSession()
  const [email, setEmail] = useState(session.account?.email ?? '')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const { pending, run } = usePendingAction()
  const created = useRef('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  useUnsavedChanges(Boolean(password || confirmation || pending))

  function submit() {
    void run(async () => {
      setError('')
      if (registration && password !== confirmation) { setError('Пароли не совпадают.'); return }
      const controller = new AbortController()
      request.current = controller
      const address = email.trim().toLowerCase()
      try {
        if (registration && created.current !== address) {
          await register(address, password, controller.signal)
          created.current = address
        }
        const profile = await signIn(address, password, controller.signal)
        navigate(profile ? paths.dashboard : paths.profile, { replace: true })
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure))
      } finally {
        if (request.current === controller) request.current = null
      }
    })
  }

  return <section className={styles.page}>
    <RhythmHeader title={registration ? 'Регистрация' : 'Вход'} subtitle={registration
      ? 'Создайте пространство для своего идеального дня' : 'Рады видеть вас снова'} backTo={registration ? undefined : paths.register} backLabel="К регистрации" />
    <div className={styles.columns}>
      <aside className={styles.intro}>
        <h2>{registration ? 'У каждого дня есть свой ритм.' : 'С возвращением в свой ритм.'}</h2>
        <p>Планируйте задачи и оставляйте время для отдыха.</p>
        {registration ? <svg viewBox="0 0 360 110" aria-hidden="true" className={styles.rhythms}>
          <path d="M0 64 Q60 0 120 64 T240 64 T360 64" />
          <path d="M0 53 Q60 106 120 53 T240 53 T360 53" />
          <path d="M0 81 Q45 30 100 59 T210 65 T360 42" />
        </svg> : <section className={styles.sample} aria-label="Пример расписания">
          <h3>Сегодня в фокусе</h3>
          <dl>
            <div><dt>09:00–10:30</dt><dd>Подготовить презентацию</dd></div>
            <div><dt>10:30–10:45</dt><dd>Перерыв без экрана</dd></div>
            <div><dt>11:00–11:45</dt><dd>Тренировка</dd></div>
          </dl>
        </section> }
      </aside>
      <form className={styles.form} onSubmit={event => { event.preventDefault(); submit() }}>
        <h2>{registration ? 'Начните с себя' : 'Войдите в аккаунт'}</h2>
        <label>Email
          <input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <PasswordField autoComplete={registration ? 'new-password' : 'current-password'}
          hint={registration ? 'От 8 до 128 символов.' : undefined} minLength={registration ? 8 : undefined}
          maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} />
        {registration && <PasswordField label="Подтвердите пароль" autoComplete="new-password" maxLength={128}
          required value={confirmation} onChange={event => setConfirmation(event.target.value)} />}
        <div className={styles.message}><FormError>{error}</FormError></div>
        <PendingButton className={styles.submit} type="submit" pending={pending}
          pendingText={registration ? 'Создаём аккаунт…' : 'Входим…'}>
          {registration ? 'Создать аккаунт' : 'Войти в аккаунт'}
        </PendingButton>
        <div className={styles.links}>
          <span>{registration ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
            <Link to={registration ? paths.login : paths.register}>{registration ? 'Войти' : 'Зарегистрироваться'}</Link>
          </span>
          {!session.account && <>
            <span className={styles.separator}>или</span>
            <Link className={styles.guest} to={paths.dashboard}>Продолжить без аккаунта</Link>
          </>}
        </div>
      </form>
    </div>
  </section>
}
