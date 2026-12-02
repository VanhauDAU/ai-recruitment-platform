import { GlobeIcon, ShieldCheckIcon, UserIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmployerCompanyDomainVerification } from '@/features/employer/account/verify-company-domain'
import { EmployerTrustBadgeEligibility } from '@/features/employer/account/verify-employer-account'
import {
  EmployerAccountInformation,
  EmployerAccountSettingsShell,
  EmployerAccountVerificationCard,
} from '@/widgets/employer/account-settings'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'

const TABS = [
  { value: 'account', icon: <UserIcon aria-hidden />, label: m.employer_account_tab_account(), content: <EmployerAccountInformation /> },
  {
    value: 'verification',
    icon: <ShieldCheckIcon aria-hidden />,
    label: m.employer_account_tab_verification(),
    content: <><EmployerAccountVerificationCard /><EmployerTrustBadgeEligibility /></>,
  },
  { value: 'domain', icon: <GlobeIcon aria-hidden />, label: m.employer_account_tab_domain(), content: <EmployerCompanyDomainVerification /> },
]

// Thông tin tài khoản NTD chia tab; `?tab=` giữ tab đang mở khi tải lại hoặc gửi link.
export default function EmployerAccountInformationPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('tab')
  const active = TABS.some((tab) => tab.value === requested) ? requested : 'account'

  return (
    <EmployerAccountSettingsShell title={m.employer_account_settings_nav_account()} description={m.employer_account_page_account_desc()}>
      <Tabs
        ariaLabel={m.employer_account_tabs_aria()}
        value={active}
        onChange={(value) => setSearchParams(value === 'account' ? {} : { tab: value }, { replace: true })}
        items={TABS}
        panelClassName="flex flex-col gap-4 pt-4"
      />
    </EmployerAccountSettingsShell>
  )
}
