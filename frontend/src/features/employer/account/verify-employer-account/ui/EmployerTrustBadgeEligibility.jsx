import { CircleCheckIcon, ClockIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { employerProfileKeys, getEmployerProfile, resolveEmployerBadgeEligibility } from '@/entities/account/employer-profile'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { Badge, QueryState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

function eligibleDate(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(getIntlLocale()) : ''
}

function Eligibility({ profile }) {
  const eligibility = resolveEmployerBadgeEligibility(profile)
  if (!eligibility) return null
  const reached = eligibility.criteria.filter((item) => item.passed).length
  const total = eligibility.criteria.length
  const accountAgeDate = eligibleDate(eligibility.eligible_at)

  return (
    <Panel
      title={m.employer_account_badge_title()}
      description={eligibility.verified ? m.employer_account_badge_verified() : m.employer_account_badge_progress({ reached, total })}
      actions={<Badge tone={eligibility.verified ? 'success' : 'neutral'}>{reached}/{total}</Badge>}
    >
      <ul className="grid gap-2 sm:grid-cols-2">
        {eligibility.criteria.map((criterion) => (
          <li key={criterion.key} className={`flex min-w-0 items-start gap-2 rounded-lg border border-line px-3 py-2.5 text-sm ${criterion.passed ? 'text-fg' : 'bg-subtle text-fg-subtle'}`}>
            {criterion.passed
              ? <CircleCheckIcon aria-hidden className="mt-0.5 shrink-0 text-success" />
              : <ClockIcon aria-hidden className="mt-0.5 shrink-0 text-fg-faint" />}
            <span className="min-w-0 break-words">{criterion.label}</span>
          </li>
        ))}
      </ul>
      {!eligibility.verified && accountAgeDate && (
        <p className="mt-3 text-xs leading-5 text-fg-muted">
          {m.employer_account_badge_age_before()}<strong>{accountAgeDate}</strong>
          {eligibility.minimum_account_months ? m.employer_account_badge_age_threshold({ count: eligibility.minimum_account_months }) : '.'}
        </p>
      )}
    </Panel>
  )
}

/**
 * Điều kiện nhận dấu "NTD đã xác thực" công khai. Dashboard truyền sẵn `profile`; không có
 * thì tự tải hồ sơ NTD.
 */
export default function EmployerTrustBadgeEligibility({ profile: suppliedProfile, className = '' }) {
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile, enabled: !suppliedProfile })
  return (
    <div className={className}>
      {suppliedProfile
        ? <Eligibility profile={suppliedProfile} />
        : (
            <QueryState query={profileQuery} skeleton={<SkeletonText lines={5} />} errorTitle={m.employer_account_badge_load_failed()} isEmpty={() => false}>
              {(profile) => <Eligibility profile={profile} />}
            </QueryState>
          )}
    </div>
  )
}
