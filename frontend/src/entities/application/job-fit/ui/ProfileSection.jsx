import {
  BadgeCheckIcon,
  BriefcaseIcon,
  Building2Icon,
  FileTextIcon,
  FolderGit2Icon,
  GraduationCapIcon,
  HeartIcon,
  LanguagesIcon,
  TrophyIcon,
  UserRoundIcon,
  UsersIcon,
  WrenchIcon,
} from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { durationText } from '../model/job-fit'
import { itemMonths, linkifyText } from '../model/profile-links'

const SECTIONS = {
  summary: { icon: UserRoundIcon, label: () => m.fit_profile_section_summary() },
  experience: { icon: BriefcaseIcon, label: () => m.fit_profile_section_experience(), place: Building2Icon },
  projects: { icon: FolderGit2Icon, label: () => m.fit_profile_section_projects() },
  education: { icon: GraduationCapIcon, label: () => m.fit_profile_section_education(), place: GraduationCapIcon },
  skills: { icon: WrenchIcon, label: () => m.fit_profile_section_skills() },
  certifications: { icon: BadgeCheckIcon, label: () => m.fit_profile_section_certifications() },
  awards: { icon: TrophyIcon, label: () => m.fit_profile_section_awards() },
  activities: { icon: UsersIcon, label: () => m.fit_profile_section_activities() },
  languages: { icon: LanguagesIcon, label: () => m.fit_profile_section_languages() },
  interests: { icon: HeartIcon, label: () => m.fit_profile_section_interests() },
  other: { icon: FileTextIcon, label: () => m.fit_profile_section_other() },
}
// Ký hiệu gạch đầu dòng của CV tải lên; dòng thời gian tự vẽ dấu đầu dòng.
const BULLET = /^\s*[-–—•*·+▪●○■□✓✔➢►>]+\s*/

/** Chữ có đường dẫn: đường dẫn thành link mở tab mới. */
export function LinkedText({ text }) {
  return linkifyText(text).map((token, index) =>
    token.type === 'link' ? (
      <a key={index} className="fit-link" href={token.href} target="_blank" rel="noopener noreferrer nofollow">
        {token.value}
      </a>
    ) : (
      token.value
    ),
  )
}

// 'YYYY-MM' → 'MM/YYYY'; 'YYYY' giữ nguyên.
function month(value) {
  const [year, monthPart] = String(value).split('-')
  return monthPart ? `${monthPart}/${year}` : String(value)
}

function period(item) {
  if (!item.start) return item.end ? month(item.end) : ''
  return `${month(item.start)} – ${item.end ? month(item.end) : m.fit_profile_present()}`
}

function Lines({ lines, bulleted }) {
  if (!lines.length) return null
  return (
    <ul className={`fit-entry__lines${bulleted ? ' fit-entry__lines--bulleted' : ''}`}>
      {lines.map((line, index) => (
        <li key={index}><LinkedText text={bulleted ? line.replace(BULLET, '') : line} /></li>
      ))}
    </ul>
  )
}

function Entry({ item }) {
  const heading = item.title || item.subtitle
  return (
    <li className="fit-entry">
      {heading && (
        <p className="fit-entry__head">
          <strong><LinkedText text={heading} /></strong>
          {item.title && item.subtitle && <span className="fit-entry__sub"><LinkedText text={item.subtitle} /></span>}
        </p>
      )}
      {period(item) && <p className="fit-entry__period">{period(item)}</p>}
      <Lines lines={item.lines} />
    </li>
  )
}

/** Một mốc của dòng thời gian: chức danh (bằng cấp), nơi làm (nơi học), thời gian, mô tả. */
function TimelineEntry({ item, place: Place }) {
  const months = itemMonths(item.start, item.end)
  const current = Boolean(item.start) && item.end == null
  const title = item.title || item.subtitle
  return (
    <li className={`fit-timeline__item${current ? ' fit-timeline__item--current' : ''}`}>
      {title && <p className="fit-timeline__title"><LinkedText text={title} /></p>}
      {item.title && item.subtitle && (
        <p className="fit-timeline__place">
          {Place && <Place aria-hidden="true" />}
          <span><LinkedText text={item.subtitle} /></span>
        </p>
      )}
      {item.start && (
        <p className="fit-timeline__period">
          {current ? (
            <span>{month(item.start)} –<strong className="fit-timeline__now">{m.fit_profile_current()}</strong></span>
          ) : (
            <span>{period(item)}</span>
          )}
          {months != null && <span>{durationText(months)}</span>}
        </p>
      )}
      <Lines lines={item.lines} bulleted />
    </li>
  )
}

/** Nội dung một mục của CV; mục có mốc thời gian (kinh nghiệm, học vấn, dự án) là dòng thời gian. */
export default function ProfileSection({ section }) {
  const { icon: Icon = FileTextIcon, label, place } = SECTIONS[section.key] || {}
  const count = section.items.length
  // Mục có nhiều mục con (công việc, bằng cấp…) ghi số lượng cạnh tiêu đề.
  const countable = count > 1 || Boolean(section.items[0]?.title)
  const timeline = section.items.some((item) => item.start)
  return (
    <section className="fit-section">
      <h4 className="fit-section__title">
        <Icon className="fit-section__icon" aria-hidden="true" />
        {label?.() || section.key}
        {countable && <span className="fit-section__count">{count}</span>}
      </h4>
      {timeline ? (
        <ol className="fit-timeline">
          {section.items.map((item, index) => <TimelineEntry key={index} item={item} place={place} />)}
        </ol>
      ) : (
        <ul className="fit-section__items">
          {section.items.map((item, index) => <Entry key={index} item={item} />)}
        </ul>
      )}
    </section>
  )
}
