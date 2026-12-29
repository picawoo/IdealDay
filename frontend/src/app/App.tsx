import { BrowserRouter } from 'react-router'
import { restoreSession, leaveTab, useSession } from '../modules/auth/session'
import { EmptyState } from '../shared/ui/feedback/Feedback'
import styles from '../modules/auth/Auth.module.css'
import { AppRoutes } from './router/AppRoutes'

export function App() {
  const { account, recovery } = useSession()
  if (recovery === 'checking') {
    return <main className={styles.recovery} role="status">Проверяем сессию…</main>
  }
  if (recovery) {
    const invalid = recovery === 'invalid'
    return <main className={styles.recovery}>
      <section>
        <EmptyState title={invalid ? 'Сессия истекла' : 'Не удалось проверить сессию'}>
          {invalid ? 'Войдите снова, чтобы открыть данные аккаунта.' :
            'Проверьте подключение и повторите попытку. При переходе в гостевой режим потребуется войти заново.'}
        </EmptyState>
        <div className={styles.links}>
          <button type="button" className={styles.submit} onClick={() => {
            if (invalid) {
              window.history.replaceState(null, '', '/login')
              leaveTab()
            } else void restoreSession()
          }}>{invalid ? 'Войти снова' : 'Повторить проверку'}</button>
          <button type="button" onClick={() => {
            window.history.replaceState(null, '', '/dashboard')
            leaveTab()
          }}>Продолжить как гость</button>
        </div>
      </section>
    </main>
  }
  return (
    <BrowserRouter>
      <AppRoutes key={account?.id ?? 'guest'} />
    </BrowserRouter>
  )
}
