import { ShieldCheckIcon } from 'lucide-react'
import { useState } from 'react'
import { formatAdminJobDateTime } from '@/entities/job/admin-job'
import { Badge, EmptyState, Segmented, Timeline } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { adminJobEnumLabel } from '../model/detail-presentation'

function moderationItem(event, index) {
  return {
    key: event.id ?? index,
    icon: <ShieldCheckIcon />,
    title: event.action_label,
    time: `${event.actor_email || 'Hệ thống'} · ${formatAdminJobDateTime(event.created_at)}`,
    description: (event.reason_label || event.note) && (
      <>
        {event.reason_label && <Badge>{event.reason_label}</Badge>}
        {event.note && <p className="m-0 mt-1">{event.note}</p>}
      </>
    ),
  }
}

function statusItem(event, index) {
  return {
    key: event.id ?? index,
    title: `${event.from_status ? adminJobEnumLabel(event.from_status) : 'Khởi tạo'} → ${adminJobEnumLabel(event.to_status)}`,
    time: `${event.changed_by_email || event.actor_role_label} · ${formatAdminJobDateTime(event.created_at)}`,
    description: event.note,
  }
}

export default function AdminJobHistory({ job }) {
  const [view, setView] = useState('moderation')
  const moderationEvents = job.moderation_events || []
  const statusHistory = job.status_history || []
  const items = view === 'moderation' ? moderationEvents.map(moderationItem) : statusHistory.map(statusItem)

  return (
    <Panel
      title="Lịch sử xử lý"
      description="Đối chiếu quyết định kiểm duyệt và thay đổi trạng thái"
      actions={<Badge>{`${moderationEvents.length + statusHistory.length} sự kiện`}</Badge>}
    >
      <Segmented
        block
        value={view}
        onChange={setView}
        options={[
          { label: 'Kiểm duyệt', count: moderationEvents.length, value: 'moderation' },
          { label: 'Trạng thái', count: statusHistory.length, value: 'status' },
        ]}
      />
      {items.length
        ? <Timeline className="mt-4" items={items} />
        : <EmptyState compact className="mt-4" title="Chưa có sự kiện" />}
    </Panel>
  )
}
