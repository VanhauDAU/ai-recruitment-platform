import { useState } from 'react'
import { oauthStartUrl } from '../api/auth.api'
import { getReturnUrl } from '@/shared/lib/return-url'
import useOAuthPopupLogin from '../model/use-oauth-popup-login'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Spinner } from '@/shared/ui/core'
import GoogleLogo from '@/shared/ui/google/GoogleLogo'
import './auth.css'

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="#1877F2">
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
    </svg>
  )
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="#0A66C2">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
    </svg>
  )
}

const PROVIDERS = {
  google: { label: 'Google', Icon: GoogleLogo },
  facebook: { label: 'Facebook', Icon: FacebookIcon },
  linkedin: { label: 'LinkedIn', Icon: LinkedInIcon },
}

function defaultNext() {
  const { pathname, search } = window.location
  if (!/\/(login|sign-up|register)$/.test(pathname)) return pathname + search
  return getReturnUrl(new URLSearchParams(search))
}

export default function SocialLoginButtons({
  portal = 'main',
  providers,
  action = m.account_social_action_login(),
  appearance = 'default',
  disabled = false,
  next,
  onBeforeRedirect,
  onSuccess,
}) {
  const { settings } = useSiteSettings()
  const popupLogin = useOAuthPopupLogin({ portal, onSuccess })
  const [activeKey, setActiveKey] = useState(null)
  const enabled = settings[portal === 'employer' ? 'oauth_providers_employer' : 'oauth_providers_candidate']
  const supported = portal === 'employer' ? ['google'] : ['google', 'facebook', 'linkedin']
  const keys = providers || (Array.isArray(enabled) ? supported.filter((key) => enabled.includes(key)) : supported)
  if (!keys.length) return null

  return (
    <div className="auth-social" data-appearance={appearance}>
      {keys.map((key) => {
        const { label, Icon } = PROVIDERS[key]
        const busy = popupLogin.pending && activeKey === key
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            aria-label={m.account_social_aria({ action, provider: label })}
            aria-busy={busy || undefined}
            onClick={() => {
              onBeforeRedirect?.()
              const options = { portal, next: next ?? defaultNext() }
              setActiveKey(key)
              if (popupLogin.start((nonce) => oauthStartUrl(key, { ...options, mode: 'popup', nonce }))) return
              window.location.assign(oauthStartUrl(key, options))
            }}
            className="auth-social__btn"
          >
            {busy ? <Spinner size={18} /> : <Icon />}
            <span>{appearance === 'employer' ? m.account_social_button({ action, provider: label }) : label}</span>
          </button>
        )
      })}
    </div>
  )
}
