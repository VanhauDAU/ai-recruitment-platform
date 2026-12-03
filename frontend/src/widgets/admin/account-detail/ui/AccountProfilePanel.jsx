import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminAccountKeys,
  getAdminAccountProfile,
  InitialOnboardingStatus,
} from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatMoney } from '@/shared/lib/format'
import { Button, EmptyState, QueryState, SkeletonBlock } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { hasProfileFields } from '../model/profile-value'
import CompanyProfileCard from './CompanyProfileCard'
import { ProfileFieldGrid, ProfileFieldSection } from './profile-field-display'

const PROFILE_LABELS = {
  position_title: 'Chức danh',
  company_role: 'Vai trò tại công ty',
  contact_phone: 'Số liên hệ',
  verified_phone: 'Số điện thoại đã xác minh',
  phone_verified_at: 'Xác minh điện thoại lúc',
  date_of_birth: 'Ngày sinh',
  gender: 'Giới tính',
  address: 'Địa chỉ',
  headline: 'Tiêu đề nghề nghiệp',
  bio: 'Giới thiệu',
  career_objective: 'Mục tiêu nghề nghiệp',
  current_position: 'Vị trí hiện tại',
  experience_years: 'Số năm kinh nghiệm',
  education_level: 'Trình độ học vấn',
  portfolio_url: 'Portfolio',
  github_url: 'GitHub',
  linkedin_url: 'LinkedIn',
}

const CONSENT_LABELS = {
  registration_completed_at: 'Hoàn tất đăng ký lúc',
  terms_accepted_at: 'Chấp nhận điều khoản lúc',
  terms_policy_version: 'Phiên bản điều khoản',
  dpa_accepted_at: 'Chấp nhận DPA lúc',
  marketing_opt_in: 'Đồng ý nhận thông tin',
  marketing_decided_at: 'Quyết định marketing lúc',
}

// Tab "Nhu cầu tìm việc": mong muốn khai trên hồ sơ, rồi tiêu chí có cấu trúc (job_preference).
const JOB_SEARCH_LABELS = {
  job_search_status: 'Trạng thái tìm việc',
  desired_position: 'Vị trí mong muốn',
  expected_salary_min: 'Lương mong muốn tối thiểu',
  expected_salary_max: 'Lương mong muốn tối đa',
  preferred_location: 'Địa điểm mong muốn',
  preferred_work_type: 'Hình thức làm việc',
}

const PREFERENCE_LABELS = {
  desired_position_other: 'Vị trí khác',
  desired_salary: 'Lương mong muốn',
  experience_level: 'Mức kinh nghiệm',
  willing_to_relocate: 'Sẵn sàng chuyển nơi ở',
  desired_specializations: 'Chuyên môn mong muốn',
  preferred_provinces: 'Tỉnh/thành mong muốn',
}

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
  const salary = preference?.desired_salary_vnd ? formatMoney(preference.desired_salary_vnd) : null
  return (
    <Panel title={m.admin_account_tab_preferences()} bodyClassName="grid gap-4">
      <ProfileFieldSection title={m.admin_account_preferences_profile()}>
        <ProfileFieldGrid data={roleProfile} labels={JOB_SEARCH_LABELS} />
      </ProfileFieldSection>
      <ProfileFieldSection title={m.admin_account_preferences_structured()}>
        {preference
          ? <ProfileFieldGrid data={{ ...preference, desired_salary: salary }} labels={PREFERENCE_LABELS} />
          : <p className="m-0 text-sm text-fg-faint">{m.admin_account_preferences_empty()}</p>}
      </ProfileFieldSection>
    </Panel>
  )
}

function ProfileSection({ isEmployer, roleProfile, revealButton }) {
  const onboarding = isEmployer ? roleProfile?.initial_onboarding : null
  return (
    <Panel
      title={isEmployer ? 'Hồ sơ nhà tuyển dụng' : 'Hồ sơ cá nhân'}
      description={m.admin_account_sensitive_note()}
      actions={revealButton}
      bodyClassName="grid gap-4"
    >
      {onboarding && (
        <div className="flex flex-wrap items-start gap-x-4 gap-y-1.5 rounded-lg border border-line bg-subtle px-3 py-2.5">
          <span className="min-w-[140px] text-[13px] font-semibold leading-[22px] text-fg">{m.admin_recruiter_onboarding()}</span>
          <InitialOnboardingStatus onboarding={onboarding} />
        </div>
      )}
      <ProfileFieldSection title={m.admin_account_profile_personal()}>
        <ProfileFieldGrid data={roleProfile} labels={PROFILE_LABELS} />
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
        return <ProfileSection isEmployer={account.role === 'employer'} roleProfile={roleProfile} revealButton={revealButton} />
      }}
    </QueryState>
  )
}
