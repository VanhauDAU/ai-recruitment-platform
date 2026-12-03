import { formatAdminJobDate, formatAdminJobDateTime } from '@/entities/job/admin-job'
import { Badge, DescriptionList } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { employerWarningCount, formatAdminJobSalary } from '../model/detail-presentation'

/** Cột phải: số liệu nhanh của tin và tín nhiệm NTD để quyết định mà không phải đổi tab. */
export default function AdminJobReviewSummary({ job }) {
  const warningCount = employerWarningCount(job)
  const reports = job.pending_report_count || 0

  return (
    <Panel
      as="aside"
      title="Tóm tắt kiểm tra"
      className="xl:sticky xl:top-16"
      actions={(
        <Badge tone={warningCount ? 'warning' : 'success'}>
          {warningCount ? `${warningCount} tín hiệu cần chú ý` : 'Chưa có cảnh báo tín nhiệm'}
        </Badge>
      )}
    >
      <DescriptionList
        layout="inline"
        items={[
          { key: 'salary', label: 'Thu nhập', value: formatAdminJobSalary(job) },
          { key: 'deadline', label: 'Hạn nộp', value: formatAdminJobDate(job.deadline) },
          { key: 'submitted', label: 'Đăng lần đầu', value: formatAdminJobDateTime(job.submitted_at) },
          { key: 'reports', label: 'Báo cáo chờ', value: <span className={reports ? 'font-semibold text-danger' : undefined}>{reports}</span> },
          { key: 'published', label: 'Tin đã đăng', value: job.published_job_count || 0 },
          { key: 'level', label: 'Cấp tài khoản', value: job.employer_account_level || 0 },
        ]}
      />
    </Panel>
  )
}
