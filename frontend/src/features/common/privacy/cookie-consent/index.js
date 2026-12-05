import { lazy } from 'react'

export { default as CookieConsentBanner } from './ui/CookieConsentBanner'

export const CookiePreferencesModal = lazy(() => import('./ui/CookiePreferencesModal'))
export { default as CookieSettingsButton } from './ui/CookieSettingsButton'
