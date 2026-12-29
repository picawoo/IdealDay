import { useSyncExternalStore } from 'react'

type InstallPrompt = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
let prompt: InstallPrompt | null = null
const listeners = new Set<() => void>()

function setPrompt(value: InstallPrompt | null) {
  prompt = value
  listeners.forEach(listener => listener())
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  setPrompt(event as InstallPrompt)
})
window.addEventListener('appinstalled', () => setPrompt(null))

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useInstallPrompt() {
  const available = useSyncExternalStore(subscribe, () => prompt !== null)
  return available ? async () => {
    const current = prompt
    setPrompt(null)
    await current?.prompt().catch(() => undefined)
  } : null
}
