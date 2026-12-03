import { adminJobStatusMeta } from '@/entities/job/admin-job'
import { JobVisibilityActions } from '@/features/admin/job/enforce-job-visibility'
import { adminPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { LinkButton, StatusDot } from '@/shared/ui/core'
import { adminJobStatusTone } from '../model/detail-presentation'

const EMPLOYER_COMPLIANCE_BLOCKERS = new Set([
  'verification_required',
  'dpa_outdated',
])

/** Thanh quyết định dính đầu nội dung: trạng thái, lý do chặn công khai (một dòng) và thao tác. */
export default function AdminJobDecisionDock({ job }) {
  const blockedReasons = job.blocked_reasons || []
  const hint = blockedReasons.length
    ? `Chặn công khai: ${blockedReasons.map((item) => item.label).join(' · ')}`
    : 'Thao tác được khóa theo phiên bản đang hiển thị'
  const canOpenEmployerVerification = Boolean(job.employer_public_id)
    && blockedReasons.some((item) => EMPLOYER_COMPLIANCE_BLOCKERS.has(item.code))

  return (
    <section
      aria-label="Quyết định kiểm duyệt"
      className="z-10 flex flex-col gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-sm sm:sticky sm:top-0 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <StatusDot tone={adminJobStatusTone(job)}>
          <strong className="font-semibold">{job.status_label || adminJobStatusMeta(job).label}</strong>
        </StatusDot>
        <span className={cx('min-w-0 text-xs', blockedReasons.length ? 'text-warning' : 'text-fg-muted')}>{hint}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canOpenEmployerVerification && (
          <LinkButton size="sm" variant="ghost" to={`${adminPath(`/nha-tuyen-dung/${job.employer_public_id}`)}?tab=verification`}>
            Mở hồ sơ xác thực
          </LinkButton>
        )}
        <JobVisibilityActions job={job} />
      </div>
    </section>
  )
}
