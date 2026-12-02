import { ClockIcon, GlobeIcon, GraduationCapIcon, LanguagesIcon, LayersIcon, LinkIcon, MailIcon, PhoneIcon, TagsIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import BrandIcon from '@/shared/ui/icons/BrandIcon'
import {
  durationText,
  educationLevelLabel,
  languageLabel,
  languageLevelLabel,
  positionLevelLabel,
} from '../model/job-fit'
import ProfileSection from './ProfileSection'
import './job-fit.css'

const BRANDS = new Set(['linkedin', 'github', 'facebook', 'instagram', 'tiktok', 'youtube', 'x'])
const CONTACT_ICONS = { email: MailIcon, phone: PhoneIcon, website: GlobeIcon }
const CONTACT_LABELS = {
  email: () => m.fit_profile_contact_email(),
  phone: () => m.fit_profile_contact_phone(),
  website: () => m.fit_profile_contact_website(),
}

function ContactIcon({ kind }) {
  if (BRANDS.has(kind)) return <BrandIcon brand={kind} className="fit-contact__icon" />
  const Icon = CONTACT_ICONS[kind] || LinkIcon
  return <Icon className="fit-contact__icon" aria-hidden="true" />
}

/** Email, số điện thoại, LinkedIn, GitHub, website: chỉ có khi người xem được phép (backend lọc). */
function Contacts({ contacts }) {
  if (!contacts?.length) return null
  return (
    <ul className="fit-contacts" aria-label={m.fit_profile_contacts()}>
      {contacts.map((contact) => {
        const external = contact.url.startsWith('http')
        return (
          <li key={contact.url}>
            <a
              className="fit-contact"
              href={contact.url}
              title={CONTACT_LABELS[contact.kind]?.() || contact.value}
              {...(external && { target: '_blank', rel: 'noopener noreferrer nofollow' })}
            >
              <ContactIcon kind={contact.kind} />
              <span>{contact.value}</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function Fact({ icon: Icon, label, children }) {
  return (
    <div className="fit-fact">
      <dt><Icon aria-hidden="true" />{label}</dt>
      <dd>{children || m.fit_profile_unknown()}</dd>
    </div>
  )
}

/**
 * Hồ sơ trích xuất từ một CV (`public_cv_profile` của backend): chức danh, liên hệ (khi người
 * xem được phép), các số liệu tóm tắt, kỹ năng nhận ra theo danh mục và nội dung đầy đủ từng
 * mục của CV; kinh nghiệm, học vấn, dự án có mốc thời gian hiện thành dòng thời gian, đường dẫn
 * trong chữ thành link. Chỉ đọc. Dùng cho ứng viên xem trước "hồ sơ NTD nhìn thấy" và cho nhà
 * tuyển dụng (hồ sơ ứng tuyển, Tìm CV).
 */
export default function ExtractedProfile({ profile }) {
  const { experience } = profile
  const groups = profile.skill_groups.filter((group) => group.skills.length)
  const sections = profile.sections || []
  return (
    <div className="fit-profile">
      <div className="fit-profile__head">
        <p className="fit-profile__title">{profile.title || m.fit_profile_title_unknown()}</p>
        <Contacts contacts={profile.contacts} />
      </div>
      <dl className="fit-facts">
        <Fact icon={ClockIcon} label={m.fit_criterion_experience()}>
          {experience.months != null && (
            <>
              {durationText(experience.months)}
              {experience.estimated && <span className="fit-tag">{m.fit_profile_estimated()}</span>}
            </>
          )}
        </Fact>
        <Fact icon={GraduationCapIcon} label={m.fit_criterion_education()}>{educationLevelLabel(profile.education_level)}</Fact>
        <Fact icon={LayersIcon} label={m.fit_criterion_position_level()}>{positionLevelLabel(profile.position_level)}</Fact>
        <Fact icon={LanguagesIcon} label={m.fit_criterion_languages()}>
          {profile.languages.length > 0 && profile.languages
            .map((row) => [languageLabel(row.code), languageLevelLabel(row.level)].filter(Boolean).join(' · '))
            .join(', ')}
        </Fact>
      </dl>

      {groups.length > 0 && (
        <section className="fit-section">
          <h4 className="fit-section__title">
            <TagsIcon className="fit-section__icon" aria-hidden="true" />
            {m.fit_profile_skills_heading()}
            <span className="fit-section__count">{groups.reduce((total, group) => total + group.skills.length, 0)}</span>
          </h4>
          {groups.map((group) => (
            <div key={group.group || 'other'} className="fit-profile__group">
              {group.group && <p className="fit-profile__group-name">{group.group}</p>}
              <ul className="fit-chips">
                {group.skills.map((name) => <li key={name} className="fit-missing">{name}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}

      {sections.map((section) => <ProfileSection key={section.key} section={section} />)}
      {sections.length === 0 && <p className="fit-empty">{m.fit_profile_sections_empty()}</p>}
    </div>
  )
}
