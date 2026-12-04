import { getIntlLocale, getLocale, m } from '@/shared/config/i18n'

const MAX_NAMES = 3

/** Tên gọi trong câu: đồng nghiệp gọi tên (từ cuối, kiểu Việt); người ngoài giữ cách xưng đã nhập. */
export function addressName(name, { colleague = false } = {}) {
  // "Anh Minh — Trưởng phòng kỹ thuật": bỏ phần chức danh sau gạch.
  const clean = String(name ?? '').split(/\s[—–-]\s|,|\(/)[0].trim()
  if (!clean || getLocale() !== 'vi') return clean
  const words = clean.split(/\s+/)
  if (colleague) return words.length > 1 ? words.at(-1) : clean
  // Từ xưng hô đứng đầu tên người ngoài ("Anh Minh") viết thường khi nằm giữa câu.
  const kinship = m.review_invite_kinship_words().split(' ')
  return kinship.includes(words[0].toLowerCase()) ? [words[0].toLowerCase(), ...words.slice(1)].join(' ') : clean
}

/**
 * Lời nhắn gợi ý cho hộp "Mời đánh giá": người nhận, ứng viên, vị trí và mục đánh giá (hồ sơ
 * hay một vòng, kèm giờ). `names` là tên gọi đã qua `addressName`.
 */
export function draftInviteMessage({ names = [], candidateName = '', jobTitle = '', round = null, roundTime = '' }) {
  const list = names.filter(Boolean)
  const recipients = !list.length
    ? m.review_invite_draft_you()
    : list.length > MAX_NAMES
      ? m.review_invite_draft_everyone()
      : new Intl.ListFormat(getIntlLocale(), { type: 'conjunction' }).format(list)
  const person = candidateName.trim() || m.review_invite_draft_candidate()
  const candidate = jobTitle.trim() ? `${person} (${jobTitle.trim()})` : person
  return round
    ? m.review_invite_draft_round({ names: recipients, candidate, round, time: roundTime })
    : m.review_invite_draft_application({ names: recipients, candidate })
}
