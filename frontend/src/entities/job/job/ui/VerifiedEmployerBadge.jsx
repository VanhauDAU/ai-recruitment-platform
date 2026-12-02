import { CircleCheckIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Popover, Tooltip } from '@/shared/ui/core'

function badgeTitle(criteria) {
  if (!criteria.length) return m.job_verified_employer()
  return (
    <div className="py-0.5">
      <p className="mb-2 text-[13px] leading-5">
        <strong>{m.job_verified_badge_employer()}</strong> {m.job_verified_badge_met_all()}
      </p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {criteria.map((item) => (
          <li key={item.key} className="flex items-start gap-2 text-xs leading-[18px]">
            <CircleCheckIcon aria-hidden fill="currentColor" stroke="#fff" className="mt-[3px] shrink-0 text-[#00b14f]" />
            <span className="min-w-0 break-words">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Public trust badge for a job poster.
 *
 * List surfaces receive only `verified`; detail surfaces may opt into the
 * backend-owned criteria breakdown. An unverified badge is deliberately not
 * rendered so public pages never expose which private trust signal is missing.
 */
export default function VerifiedEmployerBadge({
  verification,
  verified,
  showCriteria = false,
  appearance = 'icon',
  className = '',
}) {
  const isVerified = verification?.verified ?? Boolean(verified)
  if (!isVerified) return null

  const criteria = showCriteria
    ? (verification?.criteria || []).filter((item) => item?.passed !== false)
    : []
  const hasCriteria = criteria.length > 0
  const ariaLabel = criteria.length
    ? m.job_verified_employer_criteria({ count: criteria.length })
    : m.job_verified_employer()
  const label = appearance === 'label' ? m.job_verified_employer_short() : null

  const badgeClass = `inline-flex shrink-0 items-center gap-1.5 rounded-full align-middle font-medium text-[#00b14f] outline-none ${appearance === 'label' ? 'text-xs' : ''} ${className}`
  const icon = <CircleCheckIcon aria-hidden fill="currentColor" stroke="#fff" className="text-[15px]" />

  // Có tiêu chí: Popover mở khi rê, focus hoặc bấm/chạm (mobile không có rê chuột).
  if (hasCriteria) {
    return (
      <Popover
        side="bottom"
        width={300}
        openOnHover
        trigger={(
          <button
            type="button"
            aria-label={ariaLabel}
            className={`${badgeClass} cursor-help border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2`}
          >
            {icon}
            {label}
          </button>
        )}
      >
        {badgeTitle(criteria)}
      </Popover>
    )
  }
  return (
    <Tooltip side="bottom" content={badgeTitle(criteria)}>
      <span aria-label={ariaLabel} className={badgeClass}>
        {icon}
        {label}
      </span>
    </Tooltip>
  )
}
