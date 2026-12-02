import { employerReadinessAction } from '@/entities/account/employer-profile'
import { jobHoldDescription, jobHoldTitle } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, TextLink } from '@/shared/ui/core'

// Mã giữ tin đã nói ở phần tạm giữ; gia hạn là nút ở đầu trang.
const HOLD_CODES = new Set(['moderation_hold', 'account_hold'])

function issueLink(issue, job) {
  if (issue.action === 'extend_deadline') return null
  if (issue.action === 'open_campaign') {
    return job.campaign ? { label: m.employer_job_visibility_open_campaign(), to: employerAppPath(`/chien-dich/${job.campaign}`) } : null
  }
  return employerReadinessAction(issue.action)
}

/**
 * Mọi lý do ứng viên không thấy tin trong MỘT cảnh báo: tin bị quản trị viên/tài khoản giữ
 * (kèm yêu cầu sửa và nút gửi duyệt lại) và các điều kiện hiển thị còn thiếu, mỗi điều kiện
 * kèm cách khắc phục.
 */
export default function JobVisibilityAlert({ job, onResubmit, resubmitting = false }) {
  const hold = job.visibility_hold
  const issues = job.effective_state === 'hidden'
    ? (job.visibility_issues || []).filter((issue) => !HOLD_CODES.has(issue.code))
    : []
  if (!hold && !issues.length) return null

  const canResubmit = hold?.code === 'changes_requested' && hold.editable && onResubmit
  return (
    <Alert
      tone="warning"
      title={hold ? jobHoldTitle(hold) : m.employer_job_visibility_title()}
      action={canResubmit && (
        <Button size="sm" variant="primary" loading={resubmitting} onClick={onResubmit}>{m.employer_job_hold_resubmit()}</Button>
      )}
    >
      {hold?.request_note && <p className="m-0 whitespace-pre-line font-medium text-fg">{hold.request_note}</p>}
      {hold && <p className="m-0">{jobHoldDescription(hold)}</p>}
      {issues.length > 0 && (
        <ul className="m-0 mt-1 list-disc space-y-1 pl-4">
          {issues.map((issue) => {
            const link = issueLink(issue, job)
            return (
              <li key={issue.code}>
                {issue.label}
                {link && <> <TextLink to={link.to} className="font-semibold">{link.label}</TextLink></>}
              </li>
            )
          })}
        </ul>
      )}
    </Alert>
  )
}
