import { COMPANY_JOBS_TAB, companyDetailPath } from '@/entities/company/company'
import { normalizePublicUrl } from '@/entities/content/banner'

export const MATCHING_JOBS_PATH = '/tai-khoan/viec-lam-phu-hop'

export function slideHref(banner) {
  const url = normalizePublicUrl((banner.cta_url || '').trim())
  if (url) return url
  return banner.company ? companyDetailPath(banner.company) : ''
}

export function companyJobsHref(company) {
  return companyDetailPath(company, { tab: COMPANY_JOBS_TAB })
}
