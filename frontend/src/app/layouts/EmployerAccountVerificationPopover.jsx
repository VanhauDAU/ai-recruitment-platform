import { ArrowRightIcon, CircleCheckIcon, CircleIcon } from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import {
  EMPLOYER_COMPANY_SETTINGS_URL,
  EMPLOYER_PHONE_VERIFY_URL,
  EMPLOYER_VERIFY_URL,
  employerAppPath,
} from '@/shared/config/portals'
import { Progress, TextLink } from '@/shared/ui/core'

const STEPS = [
  { key: 'phone_verified', label: m.employer_workspace_verification_step_phone, to: EMPLOYER_PHONE_VERIFY_URL },
  { key: 'company_linked', label: m.employer_workspace_verification_step_company, to: `${EMPLOYER_COMPANY_SETTINGS_URL}?update=true` },
  { key: 'business_doc_approved', label: m.employer_workspace_verification_step_business_doc, to: employerAppPath('/cai-dat/giay-phep-kinh-doanh') },
]

/** Cấp xác thực tài khoản NTD: tiến độ và ba bước, mỗi bước dẫn tới nơi hoàn thành. */
export default function EmployerAccountVerificationPopover({ verification, level }) {
  return (
    <div className="flex flex-col gap-3" aria-label={m.employer_workspace_verification_popover_label()}>
      <div>
        <p className="text-[13px] text-fg-subtle">{m.employer_workspace_verification_instructions()}</p>
      </div>
      <div className="flex items-center justify-between text-[13px]">
        <strong>{m.employer_workspace_verification_level({ level: level.level, total: level.total })}</strong>
        <span className="text-fg-subtle">{m.employer_workspace_verification_completed()} {level.percent}%</span>
      </div>
      <Progress value={level.percent} label={m.employer_workspace_verification_info()} />
      <ul className="flex flex-col">
        {STEPS.map((step) => {
          const done = Boolean(verification[step.key])
          const Icon = done ? CircleCheckIcon : CircleIcon
          return (
            <li key={step.key}>
              <Link to={step.to} className="ds-nav__item">
                <Icon aria-hidden className={done ? 'text-success' : 'text-fg-faint'} />
                <span className="ds-nav__label">{step.label()}</span>
                <ArrowRightIcon aria-hidden className="text-fg-faint" />
              </Link>
            </li>
          )
        })}
      </ul>
      <TextLink to={EMPLOYER_VERIFY_URL} className="self-end text-[13px] font-semibold">{m.employer_workspace_learn_more()}</TextLink>
    </div>
  )
}
