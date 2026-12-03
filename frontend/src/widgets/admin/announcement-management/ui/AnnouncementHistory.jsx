import { CircleCheckIcon, ClockIcon, HistoryIcon } from 'lucide-react'
import { formatDateTime, VN_TIME_ZONE } from '@/shared/lib/date-time'
import { Badge, EmptyState, Timeline } from '@/shared/ui/core'
import { KIND_LABELS, SURFACE_LABELS } from '../model/announcement-options'

const AUDIT_LABELS = {
  announcement_create: 'Tạo thông báo',
  announcement_rename: 'Đổi tên vận hành',
  announcement_create_revision: 'Tạo revision mới',
  announcement_publish: 'Phát hành revision',
  announcement_pause: 'Tạm dừng',
  announcement_resume: 'Tiếp tục',
  announcement_archive: 'Lưu trữ',
  announcement_reset_dismissals: 'Hiện lại cho người đã đóng',
  announcement_duplicate: 'Nhân bản thông báo',
  announcement_create_from_duplicate: 'Tạo từ bản sao',
}

const formatDate = (value) =>
  formatDateTime(value, { dateStyle: 'medium', timeZone: VN_TIME_ZONE, fallback: 'Chưa ghi nhận' })

function Meta({ children }) {
  return <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">{children}</div>
}

export function RevisionHistory({ revisions = [] }) {
  if (!revisions.length) return <EmptyState compact title="Chưa có revision" />
  return (
    <Timeline
      items={revisions.map((revision) => ({
        key: revision.number,
        tone: revision.is_active ? 'success' : undefined,
        icon: revision.is_active ? <CircleCheckIcon aria-hidden /> : <HistoryIcon aria-hidden />,
        title: (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Revision {revision.number}</span>
            {revision.is_active && <Badge tone="success">Đang phát hành</Badge>}
            {revision.published_at && <Badge tone="info">Đã publish</Badge>}
          </span>
        ),
        time: formatDate(revision.created_at),
        description: (
          <div className="grid gap-1.5">
            <p className="text-fg">{revision.message_vi}</p>
            <Meta>
              <span>{KIND_LABELS[revision.kind] || revision.kind}</span>
              <span>Priority {revision.priority}</span>
              <span>{revision.creator?.name || 'Hệ thống'}</span>
            </Meta>
            <div className="flex flex-wrap gap-1">
              {revision.surfaces.map((surface) => <Badge key={surface}>{SURFACE_LABELS[surface] || surface}</Badge>)}
            </div>
          </div>
        ),
      }))}
    />
  )
}

function AuditPayload({ payload }) {
  return (
    <dl className="mt-1.5 grid gap-1 rounded-lg bg-subtle p-2.5 text-xs">
      {Object.entries(payload).map(([key, value]) => (
        <div key={key} className="grid gap-x-2.5 sm:grid-cols-[minmax(120px,0.35fr)_1fr]">
          <dt className="text-fg-muted">{key}</dt>
          <dd className="min-w-0 break-words">{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function AuditHistory({ events = [] }) {
  if (!events.length) return <EmptyState compact title="Chưa có sự kiện audit" />
  return (
    <Timeline
      items={events.map((event, index) => ({
        key: event.id ?? `${event.action}-${event.created_at}-${index}`,
        tone: 'info',
        icon: <ClockIcon aria-hidden />,
        title: (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{AUDIT_LABELS[event.action] || event.action}</span>
            <Badge>{event.source || 'admin'}</Badge>
          </span>
        ),
        time: `${event.actor?.name || 'Hệ thống/CLI'} · ${formatDate(event.created_at)}`,
        description: Object.keys(event.payload || {}).length > 0 && <AuditPayload payload={event.payload} />,
      }))}
    />
  )
}
