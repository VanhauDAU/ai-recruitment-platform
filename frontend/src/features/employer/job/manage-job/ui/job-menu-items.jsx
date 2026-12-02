import { CopyIcon, ExternalLinkIcon, PencilIcon, RefreshCwIcon, SquareIcon, Trash2Icon } from 'lucide-react'
import {
  employerJobPath,
  isJobEditableUnderHold,
  isJobHeld,
  publicJobUrl,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'

/** Mục "Sửa" theo trạng thái tin; null khi backend không cho sửa (bị giữ, đã đóng). */
export function jobEditItem(job) {
  const to = employerJobPath(job.public_id, '/chinh-sua')
  if (isJobEditableUnderHold(job)) return { key: 'edit', label: m.employer_job_list_edit_as_requested(), icon: <PencilIcon />, to }
  if (isJobHeld(job) || job.status === 'closed') return null
  const label = job.status === 'draft' ? m.employer_job_list_complete() : m.employer_job_list_edit()
  return { key: 'edit', label, icon: <PencilIcon />, to }
}

/**
 * Mục của Menu "…" cho một tin. `withLinks` thêm các liên kết (sửa, gia hạn, xem tin
 * công khai) khi nơi dùng chưa có nút riêng cho chúng; các lệnh đổi dữ liệu luôn có.
 */
export function jobMenuItems(job, actions, { withLinks = true } = {}) {
  const publicUrl = publicJobUrl(job)
  const links = withLinks ? [
    jobEditItem(job),
    !isJobHeld(job) && job.status === 'active' && job.is_expired && {
      key: 'extend', label: m.employer_job_list_extend(), icon: <RefreshCwIcon />, to: employerJobPath(job.public_id),
    },
    publicUrl && { key: 'public', label: m.employer_job_list_view_public(), icon: <ExternalLinkIcon />, href: publicUrl },
  ].filter(Boolean) : []
  const commands = [
    !isJobHeld(job) && { key: 'duplicate', label: m.employer_job_list_duplicate(), icon: <CopyIcon />, onSelect: () => actions.duplicate(job) },
    job.status === 'active' && !job.is_expired && {
      key: 'close', label: m.employer_job_detail_stop_hiring(), icon: <SquareIcon />, danger: true, onSelect: () => actions.requestClose(job),
    },
    job.status === 'draft' && {
      key: 'delete', label: m.employer_job_list_delete_draft(), icon: <Trash2Icon />, danger: true, onSelect: () => actions.requestDelete(job),
    },
  ].filter(Boolean)
  return [...links, ...(links.length && commands.length ? [{ type: 'separator', key: 'separator' }] : []), ...commands]
}
