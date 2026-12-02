import { useQuery } from '@tanstack/react-query'
import {
  employerProfileKeys,
  getEmployerProfile,
  resolveEmployerAccountLevelSteps,
  VerificationSteps,
} from '@/entities/account/employer-profile'
import {
  EmployerVerificationLifecycleAlert,
  getEmployerAccountVerificationLevel,
} from '@/features/employer/account/verify-employer-account'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { Alert, LinkButton, Progress, QueryState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

function LevelDetails({ profile }) {
  const verification = profile?.onboarding || {}
  const verificationCase = profile?.verification_case || {}
  const level = getEmployerAccountVerificationLevel(verification, verificationCase, profile?.account_verification ?? profile?.employer_account_level)
  const nextLevel = Math.min(level.level + 1, level.total)
  const quotaUnlocked = Boolean(
    profile?.posting_context?.verified_job_quota_eligible
    ?? profile?.verified_job_quota_eligible
    ?? profile?.account_verification?.verified_job_quota_eligible
    ?? (level.level === level.total && verification.dpa_accepted),
  )

  return (
    <Panel
      title={<>{m.employer_account_level_title()} <span className="text-brand-strong">{m.employer_account_level_value({ level: level.level, total: level.total })}</span></>}
      actions={<LinkButton to={EMPLOYER_VERIFY_URL} size="sm">{m.employer_account_level_learn_more()}</LinkButton>}
    >
      <div className="flex flex-col gap-4">
        <EmployerVerificationLifecycleAlert verificationCase={verificationCase} />
        {quotaUnlocked ? (
          <Alert tone="success" title={<>{m.employer_account_level_unlocked_before()}<strong>{m.employer_account_level_unlocked_count()}</strong>.</>} />
        ) : (
          <Alert tone="info" title={(
            <>
              {m.employer_account_level_free_before()}<strong>{m.employer_account_level_free_count()}</strong>.{' '}
              {level.level < level.total
                ? <>{m.employer_account_level_next_before()}<strong>{m.employer_account_level_value({ level: nextLevel, total: level.total })}</strong>{m.employer_account_level_next_after()} <strong>{m.employer_account_level_quota()}</strong>.</>
                : <>{m.employer_account_level_auto_unlock()} <strong>{m.employer_account_level_quota()}</strong>.</>}
            </>
          )}
          />
        )}
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-fg">{m.employer_account_checklist_title()}</span>
          <span className="text-fg-subtle">{m.employer_account_level_progress()}<strong className="text-brand-strong">{level.percent}%</strong></span>
        </div>
        <Progress value={level.percent} label={m.employer_account_checklist_title()} />
        <p className="text-sm text-fg-subtle">{m.employer_account_level_steps_intro()}</p>
        <VerificationSteps variant="compact" steps={resolveEmployerAccountLevelSteps(verification, verificationCase)} />
      </div>
    </Panel>
  )
}

/** Cấp xác thực tài khoản NTD (1–3), quota tin đăng và ba bước để lên cấp. */
export default function EmployerAccountVerificationCard() {
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  return (
    <QueryState query={profileQuery} skeleton={<Panel><SkeletonText lines={5} /></Panel>} isEmpty={() => false}>
      {(profile) => <LevelDetails profile={profile} />}
    </QueryState>
  )
}
