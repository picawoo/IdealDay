import { BrowserRouter } from 'react-router'
import { useSession } from '../modules/auth/session'
import { AppRoutes } from './router/AppRoutes'

export function App() {
  const { account } = useSession()
  return (
    <BrowserRouter>
      <AppRoutes key={account?.id ?? 'guest'} />
    </BrowserRouter>
  )
}
