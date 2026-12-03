import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, Timeline } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { buildVerificationTimeline } from '../model/event-timeline'

/** Lịch sử xử lý hồ sơ; lượt xem giấy tờ lặp trong một phút được gộp thành một dòng. */
export default function VerificationHistory({ events = [], documents = [] }) {
  const timeline = buildVerificationTimeline(events, documents)
  if (!timeline.length) return null
  return (
    <Panel title={`Lịch sử xử lý (${timeline.length})`}>
      <div className="max-h-[min(480px,60vh)] overflow-y-auto pr-2" role="region" aria-label="Danh sách lịch sử xử lý" tabIndex={0}>
        <Timeline
          items={timeline.map((event) => ({
            key: event.public_id,
            tone: event.event_type === 'rejected' ? 'danger' : undefined,
            title: (
              <>
                {event.title}
                {event.count > 1 && <Badge className="ml-2">{`${event.count} lượt`}</Badge>}
              </>
            ),
            time: `${formatDateTime(event.created_at, { fallback: 'Chưa có' })} · ${event.actor_email || 'Hệ thống'}`,
            description: event.documentLabel || undefined,
          }))}
        />
      </div>
    </Panel>
  )
}
