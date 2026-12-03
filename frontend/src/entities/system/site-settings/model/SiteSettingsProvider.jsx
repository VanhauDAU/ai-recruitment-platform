import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { siteSettingsQueries } from '../api/site-settings.queries'
import { DEFAULT_SITE_SETTINGS, SiteSettingsContext } from './site-settings-context'
import { settingText } from './use-site-settings'

function mergeSettings(data) {
  if (!data || typeof data !== 'object') return DEFAULT_SITE_SETTINGS
  return { ...DEFAULT_SITE_SETTINGS, ...data }
}

function hexToRgb(hex) {
  const raw = hex.trim().replace('#', '')
  const normalized = raw.length === 3
    ? raw.split('').map((ch) => ch + ch).join('')
    : raw
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  }
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`
}

function mixWith(color, target, weight) {
  return rgbToHex({
    r: color.r + (target.r - color.r) * weight,
    g: color.g + (target.g - color.g) * weight,
    b: color.b + (target.b - color.b) * weight,
  })
}

function ensureFaviconLink() {
  let link = document.querySelector('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  return link
}

/**
 * Cấu hình công khai cho cả ứng dụng (màu thương hiệu, favicon, công tắc tính năng). Provider nằm
 * ở bundle đầu nên đọc qua `queryClient.fetchQuery` (lõi QueryClient vốn đã tải) thay vì
 * `useQuery`, để không kéo QueryObserver vào trang đầu; vẫn dùng chung cache và cách thử lại với
 * các nơi khác đọc `siteSettingsQueries.public()`.
 */
export default function SiteSettingsProvider({ children }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState({ data: undefined, error: null, loading: true })
  const load = useCallback(() => queryClient.fetchQuery(siteSettingsQueries.public()).then(
    (data) => setState({ data, error: null, loading: false }),
    (error) => setState((current) => ({ ...current, error, loading: false })),
  ), [queryClient])
  const retry = useCallback(() => {
    setState((current) => ({ ...current, error: null, loading: true }))
    return load()
  }, [load])
  useEffect(() => { load() }, [load])

  const { data, error, loading } = state
  const settings = useMemo(() => mergeSettings(data), [data])

  useEffect(() => {
    const primaryColor = settingText(settings.brand_primary_color, DEFAULT_SITE_SETTINGS.brand_primary_color)
    const rgb = hexToRgb(primaryColor)
    const hoverColor = rgb ? mixWith(rgb, { r: 0, g: 0, b: 0 }, 0.18) : primaryColor
    const softColor = rgb ? mixWith(rgb, { r: 255, g: 255, b: 255 }, 0.9) : '#f0fbf5'

    document.documentElement.style.setProperty('--brand-primary', primaryColor)
    document.documentElement.style.setProperty('--brand-primary-hover', hoverColor)
    document.documentElement.style.setProperty('--brand-primary-soft', softColor)
  }, [settings.brand_primary_color])

  useEffect(() => {
    const faviconUrl = settingText(settings.brand_favicon_url, DEFAULT_SITE_SETTINGS.brand_favicon_url)
    if (!faviconUrl) return
    ensureFaviconLink().href = faviconUrl
  }, [settings.brand_favicon_url])

  const value = useMemo(
    () => ({ settings, loading, error, retry }),
    [settings, loading, error, retry],
  )

  return (
    <SiteSettingsContext.Provider value={value}>
      {children}
    </SiteSettingsContext.Provider>
  )
}
