import { useEffect, useState } from 'react'
import { useConsent } from './consent-context'

const STORAGE_KEY = 'color-scheme'

export function useConsentedColorScheme() {
  const { consent, status } = useConsent()
  const [scheme, setScheme] = useState('light')
  const canStore = status === 'ready' && consent.preferences
  const [restoredFor, setRestoredFor] = useState(false)
  if (canStore !== restoredFor) {
    setRestoredFor(canStore)
    const stored = canStore ? localStorage.getItem(STORAGE_KEY) : null
    if (stored === 'light' || stored === 'dark') setScheme(stored)
  }

  useEffect(() => {
    if (status === 'ready' && !consent.preferences) localStorage.removeItem(STORAGE_KEY)
  }, [consent.preferences, status])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', scheme === 'dark')
    if (status === 'ready' && consent.preferences) localStorage.setItem(STORAGE_KEY, scheme)
  }, [consent.preferences, scheme, status])

  useEffect(() => () => document.documentElement.classList.remove('dark'), [])

  return [scheme, () => setScheme((current) => (current === 'dark' ? 'light' : 'dark'))]
}
