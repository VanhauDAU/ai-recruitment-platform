import { AccountActivityTimeline } from '@/entities/account/admin-account'
import { EmployerCompanyLinkRecovery } from '@/features/admin/company/recover-employer-company-link'
import { EmployerVerificationReview } from '@/features/admin/company/review-employer-verification'
import { m } from '@/shared/config/i18n'
import { Panel } from '@/shared/ui/layout'
import AccountOverview from './AccountOverview'
import AccountProfilePanel from './AccountProfilePanel'
import AccountResourceTable from './AccountResourceTable'
import AccountSecurityPanel from './AccountSecurityPanel'
import CandidateOverview from './CandidateOverview'
import EmployerOverview from './EmployerOverview'
import EmployerRecruitment from './EmployerRecruitment'

const resourceTab = (value, label, publicId) => ({
  value,
  label,
  content: <Panel flush><AccountResourceTable publicId={publicId} resource={value} /></Panel>,
})

/** Tab theo vai trò; `value` là giá trị `?tab=` trên URL (link từ hàng chờ, email, Telegram trỏ vào). */
export function accountTabs({ account, isSuperuser, companyUpdate, onOpenTab }) {
  const publicId = account.public_id
  const security = { value: 'security', label: 'Bảo mật', content: <AccountSecurityPanel account={account} isSuperuser={isSuperuser} /> }
  const activity = (label) => ({
    value: 'activity',
    label,
    content: <Panel><AccountActivityTimeline publicId={publicId} /></Panel>,
  })

  if (account.role === 'employer') {
    return [
      {
        value: 'overview',
        label: 'Tổng quan',
        content: <EmployerOverview account={account} profilePanel={<AccountProfilePanel publicId={publicId} account={account} />} onOpenTab={onOpenTab} />,
      },
      {
        value: 'verification',
        label: 'Xác thực',
        content: (
          <EmployerVerificationReview
            casePublicId={account.context?.verification?.public_id}
            companyPublicId={account.context?.company?.public_id}
            companyUpdateRequestPublicId={companyUpdate}
            companyUpdateRequesterPublicId={publicId}
          />
        ),
      },
      {
        value: 'company',
        label: 'Công ty',
        content: (
          <div className="grid gap-4">
            <AccountProfilePanel publicId={publicId} account={account} section="company" />
            <EmployerCompanyLinkRecovery publicId={publicId} company={account.context?.company} />
          </div>
        ),
      },
      { value: 'recruitment', label: 'Tuyển dụng', content: <EmployerRecruitment publicId={publicId} /> },
      security,
      activity('Nhật ký'),
    ]
  }
  const overview = (content) => ({ value: 'overview', label: 'Tổng quan', content })
  if (account.role === 'candidate') {
    return [
      overview(<CandidateOverview account={account} onOpenTab={onOpenTab} />),
      { value: 'profile', label: 'Hồ sơ cá nhân', content: <AccountProfilePanel publicId={publicId} account={account} /> },
      {
        value: 'preferences',
        label: m.admin_account_tab_preferences(),
        content: <AccountProfilePanel publicId={publicId} account={account} section="preferences" />,
      },
      resourceTab('cvs', 'CV', publicId),
      resourceTab('applications', 'Đơn ứng tuyển', publicId),
      resourceTab('consents', 'Consent & quyền riêng tư', publicId),
      security,
      activity('Hoạt động'),
    ]
  }
  return [overview(<AccountOverview account={account} />), security, activity('Hoạt động')]
}
