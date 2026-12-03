import { BuildingIcon } from 'lucide-react'
import { adminJobStatusMeta, formatAdminJobDateTime } from '@/entities/job/admin-job'
import { m } from '@/shared/config/i18n'
import { Badge, Tooltip } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { adminJobStatusTone } from '../model/detail-presentation'

// Bằng chứng NTD nhận trách nhiệm về tin; tin công khai trước khi có cam kết thì không có.
function CommitmentBadge({ job }) {
  if (job.responsibility_accepted_at) {
    return (
      <Tooltip content={`Phiên bản cam kết ${job.responsibility_statement_version}`}>
        <Badge tone="success" tabIndex={0}>
          NTD đã cam kết · {formatAdminJobDateTime(job.responsibility_accepted_at)}
        </Badge>
      </Tooltip>
    )
  }
  if (job.status === 'draft') return null
  return (
    <Tooltip content="Tin được đăng trước khi áp dụng cam kết chịu trách nhiệm.">
      <Badge tabIndex={0}>Chưa ghi nhận cam kết</Badge>
    </Tooltip>
  )
}

/** Dòng phụ dưới tiêu đề trang chi tiết: công ty, mã tin, trạng thái và các nhãn cần chú ý. */
export default function AdminJobHeaderMeta({ job }) {
  const holds = [job.policy_hold_label, job.moderation_hold_label].filter(
    (value) => value && value !== 'Không giữ',
  )
  const changeCount = job.content_changes?.changed_count || 0
  return (
    <>
      <span className="inline-flex items-center gap-1.5"><BuildingIcon aria-hidden className="size-3.5" />{job.company_name}</span>
      <CodeBadge code={job.code} label={m.ui_code_job()} />
      <span className="flex flex-wrap gap-1">
        <Badge tone={adminJobStatusTone(job)}>{job.status_label || adminJobStatusMeta(job).label}</Badge>
        {changeCount > 0 && <Badge tone="info">Đã sửa sau khi đăng · {changeCount} thay đổi</Badge>}
        {job.is_expired && <Badge tone="warning">Quá hạn</Badge>}
        {holds.map((hold) => <Badge tone="danger" key={hold}>{hold}</Badge>)}
        <CommitmentBadge job={job} />
      </span>
    </>
  )
}
