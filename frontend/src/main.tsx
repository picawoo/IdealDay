import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { preferencesRepository } from './modules/settings/preferencesRepository'
import { readSession, startSession } from './modules/auth/session'
import { App } from './app/App'
import './app/pwa/installPrompt'
import { registerPwa } from './app/pwa/pwaRegistration'
import './shared/styles/global.css'

registerPwa()
startSession()
if (!readSession().account && !readSession().recovery) {
  // Saving the initial suggestion is optional when storage or Web Locks are unavailable.
  void preferencesRepository.initializeGuestTimeZone()?.catch(() => undefined)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
