import { resolveEmployerAccountLevelSteps, VerificationSteps } from '@/entities/account/employer-profile'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { Progress, TextLink } from '@/shared/ui/core'

/** Cấp xác thực tài khoản NTD: tiến độ và ba bước (mô hình bước của entity employer-profile). */
export default function EmployerAccountVerificationPopover({ verification, level }) {
  return (
    <div className="flex flex-col gap-3" aria-label={m.employer_workspace_verification_popover_label()}>
      <p className="text-[13px] text-fg-subtle">{m.employer_workspace_verification_instructions()}</p>
      <div className="flex items-center justify-between text-[13px]">
        <strong>{m.employer_workspace_verification_level({ level: level.level, total: level.total })}</strong>
        <span className="text-fg-subtle">{m.employer_workspace_verification_completed()} {level.percent}%</span>
      </div>
      <Progress value={level.percent} label={m.employer_workspace_verification_info()} />
      <VerificationSteps variant="compact" steps={resolveEmployerAccountLevelSteps(verification)} />
      <TextLink to={EMPLOYER_VERIFY_URL} className="self-end text-[13px] font-semibold">{m.employer_workspace_learn_more()}</TextLink>
    </div>
  )
}
