import { CircleCheckIcon, CircleXIcon, ClockIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, DescriptionList, Timeline } from '@/shared/ui/core'
import { STATUS_TONES } from '../model/data-request-filters'
import { DetailSection, NoteBox } from './DataRequestDetailSections'

function auditItem(event) {
  const rejected = event.action === 'privacy_request_rejected'
  const known = rejected || event.action === 'privacy_request_completed'
  return {
    key: event.public_id ?? `${event.action}-${event.created_at}`,
    title: rejected
      ? m.admin_privacy_detail_audit_rejected()
      : known ? m.admin_privacy_detail_audit_completed() : event.action,
    time: [event.actor_email, formatDateTime(event.created_at)].filter(Boolean).join(' · '),
    tone: rejected ? 'danger' : 'success',
    icon: rejected ? <CircleXIcon /> : <CircleCheckIcon />,
  }
}

/** Kết quả xử lý, dòng thời gian kiểm toán và các yêu cầu khác của cùng tài khoản. */
export default function DataRequestDetailAudit({ detail, account, onSelect }) {
  const others = detail.other_requests || []
  return (
    <>
      <DetailSection title={m.admin_privacy_detail_section_resolution()}>
        {detail.handled_at && (
          <DescriptionList
            columns={2}
            items={[
              { key: 'by', label: m.admin_privacy_detail_handled_by(), value: detail.handled_by_email || '—' },
              { key: 'at', label: m.admin_privacy_detail_handled_at(), value: formatDateTime(detail.handled_at) },
              { key: 'note', label: m.admin_privacy_detail_resolution_note(), value: <NoteBox>{detail.resolution_note}</NoteBox>, full: true },
            ]}
          />
        )}
        <Timeline
          items={[
            {
              key: 'submitted',
              title: m.admin_privacy_detail_audit_submitted(),
              time: `${account.email} · ${formatDateTime(detail.created_at)}`,
              icon: <ClockIcon />,
            },
            ...(detail.audit_events || []).map(auditItem),
          ]}
        />
      </DetailSection>

      {others.length > 0 && (
        <DetailSection title={m.admin_privacy_detail_section_other({ count: formatNumber(others.length) })}>
          <ul className="m-0 grid list-none gap-2 p-0">
            {others.map((item) => (
              <li key={item.public_id}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center justify-between gap-2 cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-left hover:bg-subtle"
                  onClick={() => onSelect(item.public_id)}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-fg-muted">{item.public_id}</span>
                    <span className="font-medium">{item.kind_label}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-fg-muted">{formatDateTime(item.created_at)}</span>
                    <Badge tone={STATUS_TONES[item.status]}>{item.status_label}</Badge>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}
    </>
  )
}
