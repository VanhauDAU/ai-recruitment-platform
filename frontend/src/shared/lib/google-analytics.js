// Google Analytics 4 (gtag.js), chỉ gọi sau khi người xem đồng ý nhóm Hiệu năng.
// Không có script inline: hàm gtag dựng ở đây nên CSP chỉ cần cho phép
// https://www.googletagmanager.com trong script-src.
const MEASUREMENT_ID = /^G-[A-Z0-9]{4,16}$/
const SCRIPT_ID = 'procv-gtag'

const isMeasurementId = (id) => typeof id === 'string' && MEASUREMENT_ID.test(id)

export function enableGoogleAnalytics(id) {
  if (!isMeasurementId(id)) return
  window[`ga-disable-${id}`] = false
  if (document.getElementById(SCRIPT_ID)) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', id)
  const script = document.createElement('script')
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.appendChild(script)
}

export function pauseGoogleAnalytics(id) {
  if (isMeasurementId(id)) window[`ga-disable-${id}`] = true
}

export function clearGoogleAnalyticsCookies() {
  const labels = window.location.hostname.split('.')
  const domains = ['', ...labels.slice(0, -1).map((_, i) => `; domain=.${labels.slice(i).join('.')}`)]
  document.cookie.split(';').forEach((pair) => {
    const name = pair.split('=')[0].trim()
    if (!/^_ga(_|$)/.test(name)) return
    domains.forEach((domain) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`
    })
  })
}
