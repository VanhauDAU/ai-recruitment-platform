import {
  durationText,
  educationLevelLabel,
  fitLevelLabel,
  languageLabel,
  languageLevelLabel,
  positionLevelLabel,
} from '@/entities/application/job-fit'
import { candidateStateLabel } from '@/features/employer/candidate/search-candidates'
import { m } from '@/shared/config/i18n'

// Nhãn ngoại ngữ dùng chung viết thường để ghép trong câu ("tiếng Anh"); đầu dòng thì viết hoa.
const capitalize = (text) => text.charAt(0).toLocaleUpperCase('vi') + text.slice(1)

// 'YYYY-MM' → 'MM/YYYY'.
function month(value) {
  const [year, part] = String(value).split('-')
  return part ? `${part}/${year}` : String(value)
}

/** Mốc "MM/YYYY – MM/YYYY" của một công việc trong CV. */
export function experiencePeriod(item) {
  if (!item.start) return item.end ? month(item.end) : ''
  return `${month(item.start)} – ${item.end ? month(item.end) : m.fit_profile_present()}`
}

/** "Tiếng Anh – B2" của một ngoại ngữ. */
export function languageText(item) {
  return capitalize([languageLabel(item.code), languageLevelLabel(item.level)].filter(Boolean).join(' – '))
}

/** Một dòng học vấn ("Trường – Ngành"). */
export const educationText = (item) => [item.title, item.subtitle].filter(Boolean).join(' – ')

// Excel của trang kết quả: đúng các trường thẻ ẩn danh đã hiện (không họ tên, liên hệ hay tệp CV).
export const CANDIDATE_EXPORT_COLUMNS = [
  { key: 'code', label: m.employer_workspace_search_csv_code() },
  { key: 'score', label: m.employer_workspace_search_csv_score() },
  { label: m.employer_workspace_search_csv_level(), value: (candidate) => fitLevelLabel(candidate.level) },
  { label: m.employer_workspace_search_title_label(), value: (candidate) => candidate.title || m.employer_workspace_search_title_unknown() },
  { label: m.employer_workspace_app_status_label(), value: (candidate) => candidateStateLabel(candidate) || '' },
  { label: m.employer_workspace_search_position_level(), value: (candidate) => positionLevelLabel(candidate.position_level) },
  { key: 'desired_positions', label: m.employer_workspace_search_csv_desired() },
  { key: 'provinces', label: m.employer_workspace_search_province() },
  { label: m.employer_workspace_search_years(), value: (candidate) => (candidate.experience_months > 0 ? durationText(candidate.experience_months) : '') },
  {
    label: m.fit_profile_section_experience(),
    value: (candidate) => candidate.experience.map((item) => [experiencePeriod(item), item.title].filter(Boolean).join(' ')),
  },
  {
    label: m.fit_profile_section_education(),
    value: (candidate) => (candidate.education.length ? candidate.education.map(educationText) : educationLevelLabel(candidate.education_level)),
  },
  { label: m.fit_profile_section_languages(), value: (candidate) => candidate.languages.map(languageText) },
  { key: 'matched_skills', label: m.employer_workspace_search_csv_skills() },
  { key: 'cv_updated_at', label: m.employer_workspace_search_csv_updated() },
]
