import { Building2Icon, FileCheckIcon, LockIcon, SettingsIcon, Share2Icon, ShieldCheckIcon, UserIcon } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { m } from '@/shared/config/i18n'
import {
  EMPLOYER_ACCOUNT_SETTINGS_URL,
  EMPLOYER_BUSINESS_LICENSE_URL,
  EMPLOYER_COMPANY_SETTINGS_URL,
  EMPLOYER_DATA_PROTECTION_URL,
  EMPLOYER_GENERAL_SETTINGS_URL,
  EMPLOYER_INTEGRATIONS_URL,
  EMPLOYER_PASSWORD_SETTINGS_URL,
  EMPLOYER_PHONE_VERIFY_URL,
} from '@/shared/config/portals'
import { Field, Select } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'

const ITEMS = [
  { to: EMPLOYER_PASSWORD_SETTINGS_URL, label: m.employer_account_settings_nav_password(), icon: LockIcon },
  { to: EMPLOYER_ACCOUNT_SETTINGS_URL, label: m.employer_account_settings_nav_account(), icon: UserIcon },
  { to: EMPLOYER_BUSINESS_LICENSE_URL, label: m.employer_account_docs_business_registration(), icon: FileCheckIcon },
  { to: EMPLOYER_DATA_PROTECTION_URL, label: m.employer_account_settings_nav_dpa(), icon: ShieldCheckIcon },
  { to: EMPLOYER_COMPANY_SETTINGS_URL, label: m.employer_account_settings_nav_company(), icon: Building2Icon },
  { to: EMPLOYER_INTEGRATIONS_URL, label: m.employer_account_settings_nav_integrations(), icon: Share2Icon },
  { to: EMPLOYER_GENERAL_SETTINGS_URL, label: m.employer_account_settings_nav_general(), icon: SettingsIcon },
]
// Trang con không có mục riêng thì sáng mục cha (xác thực số điện thoại thuộc thông tin tài khoản).
const PARENT_OF = { [EMPLOYER_PHONE_VERIFY_URL]: EMPLOYER_ACCOUNT_SETTINGS_URL }

/**
 * Khung trang cài đặt tài khoản NTD: đầu trang (tiêu đề, mô tả, nút quay lại khi có), danh sách
 * mục bên trái trên màn rộng và ô chọn mục trên màn hẹp; nội dung từng mục do trang truyền vào.
 */
export default function EmployerAccountSettingsShell({ title, description, back, onBack, actions, children }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = PARENT_OF[pathname] || pathname

  return (
    <Page>
      <PageHeader title={title} description={description} back={back} onBack={onBack} actions={actions} />
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
        <nav aria-label={m.employer_account_settings_nav_aria()} className="min-w-0">
          <div className="lg:hidden">
            <Field label={m.employer_account_settings_section()}>
              <Select
                value={ITEMS.some((item) => item.to === active) ? active : null}
                placeholder={m.employer_account_settings_choose_section()}
                onChange={(value) => navigate(value)}
                options={ITEMS.map((item) => ({ value: item.to, label: item.label, icon: <item.icon aria-hidden /> }))}
              />
            </Field>
          </div>
          <ul className="ds-panel hidden flex-col gap-0.5 p-2 lg:flex">
            {ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link to={to} className="ds-nav__item" aria-current={active === to ? 'page' : undefined}>
                  <span className="ds-nav__icon" aria-hidden><Icon /></span>
                  <span className="ds-nav__label">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
      </div>
    </Page>
  )
}
