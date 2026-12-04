import { m } from '@/shared/config/i18n'

const PAGE_TIPS = [
  { kind: 'job_detail', pattern: /^\/(viec-lam|jobs)\/(?!tai\/)[^/]+\/?$|^\/brand\/[^/]+\/tuyen-dung\/[^/]+/, text: m.candidate_feedback_mascot_tip_job_detail },
  { kind: 'jobs', pattern: /^\/(viec-lam|jobs)\/?$|^\/viec-lam\/tai\//, text: m.candidate_feedback_mascot_tip_jobs },
  { kind: 'nearby', pattern: /^\/viec-lam-gan-ban/, text: m.candidate_feedback_mascot_tip_nearby },
  { kind: 'cv_templates', pattern: /^\/(mau-cv|cv-templates)/, text: m.candidate_feedback_mascot_tip_cv_templates },
  { kind: 'upload_cv', pattern: /^\/tai-cv-len/, text: m.candidate_feedback_mascot_tip_upload_cv },
  { kind: 'compare', pattern: /^\/so-sanh-viec-lam/, text: m.candidate_feedback_mascot_tip_compare },
  { kind: 'blog', pattern: /^\/blog/, text: m.candidate_feedback_mascot_tip_blog },
  { kind: 'help', pattern: /^\/tro-giup/, text: m.candidate_feedback_mascot_tip_help, feedback: true },
  { kind: 'account', pattern: /^\/tai-khoan\//, text: m.candidate_feedback_mascot_tip_account },
  { kind: 'company', pattern: /^\/cong-ty\/[^/]+/, text: m.candidate_feedback_mascot_tip_company },
]

export function pageTipFor(pathname) {
  const tip = PAGE_TIPS.find(({ pattern }) => pattern.test(pathname))
  return tip ? { kind: tip.kind, text: tip.text(), feedback: Boolean(tip.feedback) } : null
}

const SHOWN_KEY = 'procv_feedback_mascot_tips'

export function tipShownThisSession(kind) {
  try {
    return JSON.parse(window.sessionStorage.getItem(SHOWN_KEY) || '[]').includes(kind)
  } catch {
    return false
  }
}

export function markTipShown(kind) {
  try {
    const shown = JSON.parse(window.sessionStorage.getItem(SHOWN_KEY) || '[]')
    if (!shown.includes(kind)) window.sessionStorage.setItem(SHOWN_KEY, JSON.stringify([...shown, kind]))
  } catch {
  }
}
