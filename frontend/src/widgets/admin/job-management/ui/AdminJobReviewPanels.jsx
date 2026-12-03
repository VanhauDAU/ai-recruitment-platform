import { CircleAlertIcon, CircleCheckIcon, UserIcon } from 'lucide-react'
import { adminPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { Alert, Badge, DescriptionList, EmptyState, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { adminJobEnumLabel, employerWarningCount } from '../model/detail-presentation'

function TrustSignal({ ok, children }) {
  const Icon = ok ? CircleCheckIcon : CircleAlertIcon
  return (
    <li className={cx('flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs', ok ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
      <Icon aria-hidden className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </li>
  )
}

function ContactPanel({ job }) {
  const contact = job.application_contact
  return (
    <Panel
      title="Thông tin nhận hồ sơ"
      description="Dữ liệu nhạy cảm, chỉ hiển thị theo quyền kiểm duyệt"
      actions={<Badge>{job.can_view_sensitive_contact ? 'Theo quyền' : 'Bị giới hạn'}</Badge>}
    >
      {!job.can_view_sensitive_contact ? (
        <Alert title="Bạn không có quyền xem thông tin liên hệ nhạy cảm." />
      ) : contact ? (
        <DescriptionList layout="inline" emptyValue="—" items={[
          { key: 'recipient', label: 'Người nhận', value: contact.recipient_name },
          { key: 'phone', label: 'Điện thoại', value: contact.phone },
          { key: 'emails', label: 'Email', value: contact.emails?.map((item) => item.email).join(', ') },
        ]} />
      ) : <EmptyState compact title="Chưa có thông tin liên hệ" />}
    </Panel>
  )
}

function ReportsPanel({ job }) {
  return (
    <Panel
      title="Báo cáo liên quan"
      description="Phản ánh liên quan trực tiếp đến tin này"
      actions={<Badge>{`${job.pending_report_count || 0} đang chờ`}</Badge>}
    >
      {job.reports?.length ? (
        <ul className="m-0 grid list-none divide-y divide-line p-0">
          {job.reports.map((report) => (
            <li key={report.public_id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm font-semibold">{report.reason_label}</strong>
                <Badge>{adminJobEnumLabel(report.status)}</Badge>
              </div>
              <p className="m-0 mt-1 text-xs text-fg-muted">{report.detail || report.resolution_note || 'Không có mô tả'}</p>
            </li>
          ))}
        </ul>
      ) : <EmptyState compact title="Chưa có báo cáo" />}
    </Panel>
  )
}

function EmployerPanel({ job }) {
  const warningCount = employerWarningCount(job)
  return (
    <Panel
      title="Tín hiệu nhà tuyển dụng"
      description="Tài khoản và lịch sử đăng tin"
      actions={<Badge tone={warningCount ? 'warning' : 'success'}>{warningCount ? `${warningCount} lưu ý` : 'Ổn định'}</Badge>}
    >
      <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
        <TrustSignal ok={job.employer_verification_completed}>
          Hồ sơ NTD: {job.employer_verification_completed ? 'đã xác thực' : 'chưa xác thực'}
        </TrustSignal>
        <TrustSignal ok={job.employer_email_verified}>
          Email: {job.employer_email_verified ? 'đã xác thực' : 'chưa xác thực'}
        </TrustSignal>
        <TrustSignal ok={job.employer_phone_verified}>
          Điện thoại: {job.employer_phone_verified ? 'đã xác thực' : 'chưa xác thực'}
        </TrustSignal>
        <TrustSignal ok={job.employer_account_level >= 3}>
          Cấp tài khoản {job.employer_account_level || 0}
        </TrustSignal>
      </ul>
      <DescriptionList layout="inline" emptyValue="—" className="mt-4" items={[
        { key: 'employer', label: 'Người đăng', value: job.employer_name },
        { key: 'email', label: 'Email tài khoản', value: job.employer_email },
        { key: 'role', label: 'Vai trò công ty', value: job.company_role_label },
        { key: 'status', label: 'Tình trạng', value: adminJobEnumLabel(job.employer_account_status) },
      ]} />
      <TextLink to={adminPath(`/nha-tuyen-dung/${job.employer_public_id}`)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium">
        <UserIcon aria-hidden className="size-4" /> Xem hồ sơ nhà tuyển dụng
      </TextLink>
    </Panel>
  )
}

export default function AdminJobReviewPanels({ job, tab }) {
  if (tab === 'contact') return <ContactPanel job={job} />
  if (tab === 'reports') return <ReportsPanel job={job} />
  return <EmployerPanel job={job} />
}
