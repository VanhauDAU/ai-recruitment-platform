import { TriangleAlert } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/core'

/** Dòng phụ của một tin trong chiến dịch: vai trò, số người cần tuyển, hạn nộp, cảnh báo hạn nộp. */
export default function LaunchJobMeta({ job, badge, targetDate, problems = [] }) {
  // Lỗi từ bước kiểm tra của máy chủ là chuẩn; cảnh báo hạn nộp tự tính chỉ dùng khi chưa có.
  const lateDeadline = targetDate && job.deadline && job.deadline > targetDate
  const warnings = problems.length ? problems : lateDeadline ? [m.employer_campaign_select_late_deadline()] : []
  return (
    <span className="mt-1 flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
        {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
        {job.number_of_vacancies ? <span>{m.employer_campaign_select_vacancies({ count: job.number_of_vacancies })}</span> : null}
        <span>{m.employer_campaign_select_deadline({ date: formatDate(job.deadline, { fallback: m.employer_campaign_select_no_deadline() }) })}</span>
      </span>
      {warnings.map((warning) => (
        <span key={warning} className="flex items-start gap-1.5 text-xs text-warning">
          <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" /> {warning}
        </span>
      ))}
    </span>
  )
}
