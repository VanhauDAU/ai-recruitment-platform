import { m } from '@/shared/config/i18n'

// Gợi ý theo trang ứng viên đang đứng: so pathname với từng mẫu theo thứ tự, mẫu đầu tiên
// khớp thắng (chi tiết tin đứng trước danh sách việc). `kind` dùng để chỉ tự nói một lần
// mỗi loại trang trong phiên; `feedback` = bấm bong bóng thì mở form góp ý.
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

/** `{ kind, text, feedback }` cho trang hiện tại, `null` khi trang không có gợi ý riêng. */
export function pageTipFor(pathname) {
  const tip = PAGE_TIPS.find(({ pattern }) => pattern.test(pathname))
  return tip ? { kind: tip.kind, text: tip.text(), feedback: Boolean(tip.feedback) } : null
}

const SHOWN_KEY = 'procv_feedback_mascot_tips'

/** Loại trang đã được robot tự nói gợi ý trong phiên này. */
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
    // Không lưu được thì lần sau nói lại, không ảnh hưởng gì.
  }
}
