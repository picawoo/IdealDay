import { useEffect, useRef, useState } from 'react'
import { apiMessage } from '../../shared/api/client'
import { usePendingAction } from '../../shared/lib/usePendingAction'
import { FormError, PendingButton } from '../../shared/ui/feedback/Feedback'
import { signIn, useSession } from './session'
import { PasswordField } from './PasswordField'
import styles from './Auth.module.css'

export function SessionNotice() {
  const { account, expired } = useSession()
  const { pending, run } = usePendingAction()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  if (!account || !expired) return null
  return <section className={styles.sessionNotice} aria-label="Сессия истекла">
    <strong>Сессия истекла</strong>
    <p>Локальные данные доступны. Для сохранения профиля войдите снова.</p>
    <form onSubmit={event => {
      event.preventDefault()
      void run(async () => {
        setError('')
        const controller = new AbortController()
        request.current = controller
        try {
          await signIn(account.email, password, controller.signal, account.id)
          setPassword('')
        } catch (failure) {
          if (!controller.signal.aborted) setError(apiMessage(failure))
        }
      })
    }}>
      <label>Email аккаунта<input type="email" autoComplete="username" value={account.email} readOnly /></label>
      <PasswordField eye autoComplete="current-password" required value={password}
        onChange={event => setPassword(event.target.value)} />
      <PendingButton className={styles.submit} type="submit" pending={pending} pendingText="Входим…">Войти снова</PendingButton>
    </form>
    <FormError>{error}</FormError>
  </section>
}
