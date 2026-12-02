import { employerReadinessAction } from '@/entities/account/employer-profile'
import { m } from '@/shared/config/i18n'

// Mã `publish_blockers` của posting context → hành động khắc phục.
const BLOCKER_ACTIONS = {
  verification_required: 'open_verification',
  dpa_outdated: 'accept_current_dpa',
  compliance_hold_active: 'contact_support',
}

/**
 * Hạn mức đăng tin dưới dạng một mục thông báo đầu form: `{ key, tone, title, description,
 * links }`. Bị chặn thì tone `warning` kèm cách khắc phục từng điều kiện.
 */
export function postingQuotaNotice(postingContext) {
  if (!postingContext) return null
  const remaining = postingContext.publish_remain
  const limit = postingContext.publish_limit
  const remainingLabel = remaining == null || limit == null ? m.employer_job_quota_unknown() : `${remaining}/${limit}`
  const eligibleDescription = m.employer_job_quota_eligible_description({ remaining: remainingLabel })
  const blockers = postingContext.publish_blockers || []
  const notice = (state, tone, title, description, links = []) => ({ key: 'quota', state, tone, title, description, links })

  if (!postingContext.job_postable) {
    if (blockers.length) {
      return notice('blocked', 'warning', m.employer_job_quota_blocked_title(), m.employer_job_quota_blocked_with_blockers(), blockers.map((blocker) => {
        const action = employerReadinessAction(BLOCKER_ACTIONS[blocker.code])
        return { key: blocker.code, text: blocker.label, label: action?.label, to: action?.to }
      }))
    }
    return notice(
      'blocked',
      'warning',
      postingContext.block_reason || m.employer_job_quota_blocked_title(),
      postingContext.verified_job_quota_eligible ? eligibleDescription : m.employer_job_quota_blocked_unverified(),
    )
  }
  if (postingContext.verified_job_quota_eligible) {
    return notice('eligible', 'success', `${m.employer_job_quota_title()} · ${m.employer_job_quota_unlocked()}`, eligibleDescription)
  }
  return notice(
    'free',
    'info',
    `${m.employer_job_quota_free_title()} · ${m.employer_job_quota_in_use()}`,
    postingContext.verified_publish_limit
      ? m.employer_job_quota_free_with_limit({ remaining: remainingLabel, limit: postingContext.verified_publish_limit })
      : m.employer_job_quota_free_extended({ remaining: remainingLabel }),
  )
}
