import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminAccountKeys,
  getAdminAccountProfile,
  InitialOnboardingStatus,
} from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatDate, formatMoney } from '@/shared/lib/format'
import { Button, EmptyState, QueryState, SkeletonBlock } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { experienceLevelLabel, experienceText, jobSearchStatus, relocateText, workTypeLabel } from '../model/candidate-profile'
import { hasProfileFields } from '../model/profile-value'
import CompanyProfileCard from './CompanyProfileCard'
import { ProfileFieldGrid, ProfileFieldSection, ProfileTextBlock } from './profile-field-display'

const EMPLOYER_PROFILE_LABELS = {
  position_title: 'Chức danh',
  company_role: 'Vai trò tại công ty',
  contact_phone: 'Số liên hệ',
  verified_phone: 'Số điện thoại đã xác minh',
  phone_verified_at: 'Xác minh điện thoại lúc',
  gender: 'Giới tính',
}

const CONSENT_LABELS = {
  registration_completed_at: 'Hoàn tất đăng ký lúc',
  terms_accepted_at: 'Chấp nhận điều khoản lúc',
  terms_policy_version: 'Phiên bản điều khoản',
  dpa_accepted_at: 'Chấp nhận DPA lúc',
  marketing_opt_in: 'Đồng ý nhận thông tin',
  marketing_decided_at: 'Quyết định marketing lúc',
}

// Nhãn tính lúc render để đổi ngôn ngữ không cần tải lại module.
const candidatePersonalLabels = () => ({
  phone: m.admin_candidate_field_phone(),
  date_of_birth: m.admin_candidate_field_dob(),
  gender: m.admin_candidate_field_gender(),
  address: m.admin_candidate_field_address(),
})
const candidateCareerLabels = () => ({
  headline: m.admin_candidate_field_headline(),
  current_position: m.admin_candidate_field_current_position(),
  experience: m.admin_candidate_field_experience(),
  education_level: m.admin_candidate_field_education(),
})
const CANDIDATE_LINK_LABELS = { portfolio_url: 'Portfolio', github_url: 'GitHub', linkedin_url: 'LinkedIn' }
// Tab "Nhu cầu tìm việc": mong muốn khai trên hồ sơ, rồi tiêu chí có cấu trúc (job_preference).
const jobSearchLabels = () => ({
  job_search_status: m.admin_candidate_field_search_status(),
  desired_position: m.admin_candidate_field_desired_position(),
  expected_salary_min: 'Lương mong muốn tối thiểu',
  expected_salary_max: 'Lương mong muốn tối đa',
  preferred_location: m.admin_candidate_field_location(),
  preferred_work_type: m.admin_candidate_field_work_type(),
})
const preferenceLabels = () => ({
  desired_position_other: 'Vị trí khác',
  desired_salary: 'Lương mong muốn',
  experience_level: 'Mức kinh nghiệm',
  willing_to_relocate: m.admin_candidate_field_relocate(),
  desired_specializations: m.admin_candidate_field_specializations(),
  preferred_provinces: 'Tỉnh/thành mong muốn',
})

const money = (value) => (value === null || value === undefined || value === '' ? value : formatMoney(value))
// Ngày sinh bị che trả về dạng "***-15"; chỉ định dạng khi là ngày đầy đủ.
const dateOnly = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? formatDate(value) : value)

function RevealButton({ reveal, onToggle }) {
  return (
    <Button size="sm" icon={reveal ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />} onClick={onToggle}>
      {reveal ? m.admin_account_hide_sensitive() : m.admin_account_reveal_sensitive()}
    </Button>
  )
}

function CompanySection({ company, revealButton }) {
  if (company) return <CompanyProfileCard company={company} description={m.admin_account_sensitive_note()} actions={revealButton} />
  return (
    <Panel title="Thông tin công ty">
      <EmptyState compact title="Tài khoản chưa liên kết công ty nào" />
    </Panel>
  )
}

function PreferencesSection({ roleProfile }) {
  const preference = roleProfile?.job_preference
  const declared = {
    ...roleProfile,
    job_search_status: jobSearchStatus(roleProfile?.job_search_status)?.label ?? '',
    expected_salary_min: money(roleProfile?.expected_salary_min),
    expected_salary_max: money(roleProfile?.expected_salary_max),
    preferred_work_type: workTypeLabel(roleProfile?.preferred_work_type),
  }
  return (
    <Panel title={m.admin_account_tab_preferences()} bodyClassName="grid gap-4">
      <ProfileFieldSection title={m.admin_account_preferences_profile()}>
        <ProfileFieldGrid data={declared} labels={jobSearchLabels()} />
      </ProfileFieldSection>
      <ProfileFieldSection title={m.admin_account_preferences_structured()}>
        {preference
          ? (
              <ProfileFieldGrid
                data={{
                  ...preference,
                  desired_salary: money(preference.desired_salary_vnd) ?? null,
                  experience_level: experienceLevelLabel(preference.experience_level),
                  willing_to_relocate: relocateText(preference.willing_to_relocate),
                }}
                labels={preferenceLabels()}
              />
            )
          : <p className="m-0 text-sm text-fg-faint">{m.admin_account_preferences_empty()}</p>}
      </ProfileFieldSection>
    </Panel>
  )
}

function CandidateProfileSection({ account, roleProfile, revealButton }) {
  const personal = { phone: account?.phone ?? '', ...roleProfile, date_of_birth: dateOnly(roleProfile?.date_of_birth) }
  const career = { ...roleProfile, experience: experienceText(roleProfile) }
  return (
    <Panel title="Hồ sơ cá nhân" description={m.admin_account_sensitive_note()} actions={revealButton} bodyClassName="grid gap-4">
      <ProfileFieldSection title={m.admin_account_profile_personal()}>
        <ProfileFieldGrid data={personal} labels={candidatePersonalLabels()} />
      </ProfileFieldSection>
      <ProfileFieldSection title={m.admin_candidate_section_career()}>
        <ProfileFieldGrid data={career} labels={candidateCareerLabels()} />
      </ProfileFieldSection>
      <ProfileFieldSection title={m.admin_candidate_field_links()}>
        <ProfileFieldGrid data={roleProfile} labels={CANDIDATE_LINK_LABELS} />
      </ProfileFieldSection>
      <ProfileTextBlock label={m.admin_candidate_field_objective()} text={roleProfile?.career_objective} />
      <ProfileTextBlock label={m.admin_candidate_field_bio()} text={roleProfile?.bio} />
    </Panel>
  )
}

function EmployerProfileSection({ roleProfile, revealButton }) {
  const onboarding = roleProfile?.initial_onboarding
  return (
    <Panel title="Hồ sơ nhà tuyển dụng" description={m.admin_account_sensitive_note()} actions={revealButton} bodyClassName="grid gap-4">
      {onboarding && (
        <div className="flex flex-wrap items-start gap-x-4 gap-y-1.5 rounded-lg border border-line bg-subtle px-3 py-2.5">
          <span className="min-w-[140px] text-[13px] font-semibold leading-[22px] text-fg">{m.admin_recruiter_onboarding()}</span>
          <InitialOnboardingStatus onboarding={onboarding} />
        </div>
      )}
      <ProfileFieldSection title={m.admin_account_profile_personal()}>
        <ProfileFieldGrid data={roleProfile} labels={EMPLOYER_PROFILE_LABELS} />
      </ProfileFieldSection>
      {hasProfileFields(roleProfile, CONSENT_LABELS) && (
        <ProfileFieldSection title={m.admin_account_profile_consents()}>
          <ProfileFieldGrid data={roleProfile} labels={CONSENT_LABELS} />
        </ProfileFieldSection>
      )}
    </Panel>
  )
}

/**
 * Một phần hồ sơ theo `section` để mỗi khối chỉ hiện ở một tab: "Tổng quan"/"Hồ sơ cá nhân" lấy
 * `profile`, "Nhu cầu tìm việc" lấy `preferences`, "Công ty" lấy `company`.
 */
export default function AccountProfilePanel({ publicId, account, section = 'profile' }) {
  const [reveal, setReveal] = useState(false)
  const query = useQuery({
    queryKey: adminAccountKeys.profile(publicId, reveal),
    queryFn: ({ signal }) => getAdminAccountProfile(publicId, { reveal, signal }),
    placeholderData: keepPreviousData,
  })
  const revealButton = <RevealButton reveal={reveal} onToggle={() => setReveal((value) => !value)} />

  return (
    <QueryState query={query} skeleton={<Panel><SkeletonBlock rows={6} /></Panel>} errorTitle="Không thể tải hồ sơ" isEmpty={() => false}>
      {(profile) => {
        const roleProfile = profile?.[account.role]
        if (section === 'company') return <CompanySection company={roleProfile?.company} revealButton={revealButton} />
        if (section === 'preferences') return <PreferencesSection roleProfile={roleProfile} />
        if (account.role === 'employer') return <EmployerProfileSection roleProfile={roleProfile} revealButton={revealButton} />
        return <CandidateProfileSection account={profile?.account} roleProfile={roleProfile} revealButton={revealButton} />
      }}
    </QueryState>
  )
}
