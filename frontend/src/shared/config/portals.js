const host = window.location.hostname
const EMPLOYER_HOST = import.meta.env.VITE_EMPLOYER_HOST
const ADMIN_HOST = import.meta.env.VITE_ADMIN_HOST
const MAIN_HOST = import.meta.env.VITE_MAIN_HOST

export const IS_EMPLOYER_HOST = !!EMPLOYER_HOST && host === EMPLOYER_HOST
const IS_ADMIN_HOST = !!ADMIN_HOST && host === ADMIN_HOST
export const IS_MAIN_HOST = !IS_EMPLOYER_HOST && !IS_ADMIN_HOST

export const SERVES_EMPLOYER = EMPLOYER_HOST ? IS_EMPLOYER_HOST : !IS_ADMIN_HOST
export const SERVES_ADMIN = ADMIN_HOST ? IS_ADMIN_HOST : !IS_EMPLOYER_HOST

function commonPortalDomain() {
  const configuredHosts = [
    import.meta.env.VITE_MAIN_HOST,
    import.meta.env.VITE_EMPLOYER_HOST,
    import.meta.env.VITE_ADMIN_HOST,
  ]
    .filter(Boolean)
    .map((configuredHost) => configuredHost.toLowerCase().split('.').reverse())

  if (configuredHosts.length < 2) return ''

  const commonLabels = configuredHosts[0].filter((label, index) => (
    configuredHosts.every((labels) => labels[index] === label)
  ))

  return commonLabels.length >= 2 ? commonLabels.reverse().join('.') : ''
}

export const AUTH_SYNC_COOKIE_DOMAIN = (
  import.meta.env.VITE_AUTH_SYNC_COOKIE_DOMAIN || commonPortalDomain()
).replace(/^\./, '')

const EMPLOYER_MARKETING_BASE = EMPLOYER_HOST ? '' : '/tuyendung'
const EMPLOYER_APP_BASE = `${EMPLOYER_MARKETING_BASE}/app`
const ADMIN_APP_BASE = ADMIN_HOST ? '' : '/quan-tri'

export const employerMarketingPath = (p = '') => (
  (EMPLOYER_HOST && !IS_EMPLOYER_HOST ? `https://${EMPLOYER_HOST}` : '') + `${EMPLOYER_MARKETING_BASE}${p}` || '/'
)
export const employerAppPath = (p = '') => (
  (EMPLOYER_HOST && !IS_EMPLOYER_HOST ? `https://${EMPLOYER_HOST}` : '') + `${EMPLOYER_APP_BASE}${p}`
)
export const adminPath = (p = '') => (
  (ADMIN_HOST && !IS_ADMIN_HOST ? `https://${ADMIN_HOST}` : '') + `${ADMIN_APP_BASE}${p}` || '/'
)
export const mainSitePath = (p) => (MAIN_HOST && !IS_MAIN_HOST ? `https://${MAIN_HOST}` : '') + p

const ADMIN_PATH_PREFIXES = [ADMIN_APP_BASE, '/admin']
export const isAdminPath = (path) => IS_ADMIN_HOST
  || (!ADMIN_HOST && ADMIN_PATH_PREFIXES.some((base) => path === base || path.startsWith(`${base}/`)))

export const EMPLOYER_PORTAL_URL = employerMarketingPath()
export const EMPLOYER_LOGIN_URL = employerAppPath('/dang-nhap')

export const EMPLOYER_FORGOT_PASSWORD_URL = employerAppPath('/quen-mat-khau')
export const EMPLOYER_ACCOUNT_VERIFY_URL = employerAppPath('/xac-thuc-email')
export const EMPLOYER_COMPLETE_PROFILE_URL = employerAppPath('/hoan-thien-ho-so')
export const EMPLOYER_VERIFY_URL = employerAppPath('/xac-thuc-tai-khoan')
export const EMPLOYER_PHONE_VERIFY_URL = employerAppPath('/xac-thuc-so-dien-thoai')
export const EMPLOYER_ACCOUNT_SETTINGS_URL = employerAppPath('/cai-dat/thong-tin-tai-khoan')
export const EMPLOYER_PASSWORD_SETTINGS_URL = employerAppPath('/cai-dat/mat-khau')
export const EMPLOYER_COMPANY_SETTINGS_URL = employerAppPath('/cai-dat/cong-ty')
export const EMPLOYER_BUSINESS_LICENSE_URL = employerAppPath('/cai-dat/giay-phep-kinh-doanh')
export const EMPLOYER_DATA_PROTECTION_URL = employerAppPath('/cai-dat/bao-ve-du-lieu-ca-nhan')
export const EMPLOYER_GENERAL_SETTINGS_URL = employerAppPath('/cai-dat/chung')
export const EMPLOYER_INTEGRATIONS_URL = employerAppPath('/cai-dat/tich-hop')

export const MAIN_LOGIN_URL = mainSitePath('/dang-nhap')

export const MAIN_PORTAL_URL = mainSitePath('/')
export const MAIN_SITE_DOMAIN = MAIN_HOST || window.location.host

export const MAIN_FORGOT_PASSWORD_URL = mainSitePath('/quen-mat-khau')

export const HOME_BY_ROLE = {
  candidate: '/',
  employer: employerAppPath('/tong-quan'),
  admin: adminPath('/tong-quan'),
}

export function getCurrentPortal() {
  const path = window.location.pathname
  if (IS_EMPLOYER_HOST || (!EMPLOYER_HOST && (path === EMPLOYER_MARKETING_BASE || path.startsWith(`${EMPLOYER_MARKETING_BASE}/`)))) {
    return 'employer'
  }
  if (isAdminPath(path)) {
    return 'admin'
  }
  return 'main'
}

export function getAuthStorageKeys(portal = getCurrentPortal()) {
  const prefix = portal === 'employer' || portal === 'admin' ? portal : 'main'
  return {
    access: `${prefix}_access_token`,
    refresh: `${prefix}_refresh_token`,
  }
}
