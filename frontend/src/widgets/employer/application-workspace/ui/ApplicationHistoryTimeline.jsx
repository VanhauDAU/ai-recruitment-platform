import { APPLICATION_STATUS_TONES, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Button, SkeletonText, Timeline } from '@/shared/ui/core'

const NOTICE_TONES = { delivered: 'text-success', scheduled: 'text-warning' }

function noticeText(notice) {
  if (!notice) return null
  if (notice.state === 'delivered') {
    const delivered = m.employer_workspace_app_notice_delivered({ date: formatDateTime(notice.delivered_at) })
    return notice.email_sent_at ? `${delivered} · ${m.employer_workspace_app_notice_email_sent()}` : delivered
  }
  if (notice.state === 'scheduled') return m.employer_workspace_app_notice_scheduled({ date: formatDateTime(notice.deliver_at) })
  if (notice.state === 'superseded') return m.employer_workspace_app_notice_superseded()
  return m.employer_workspace_app_notice_reverted()
}

/** Lịch sử trạng thái của hồ sơ, mới nhất trên cùng, kèm tình trạng thông báo cho ứng viên. */
export default function ApplicationHistoryTimeline({ items, loading, error, onRetry }) {
  if (loading) return <SkeletonText lines={4} />
  if (error) {
    return (
      <Alert
        tone="warning"
        title={m.employer_workspace_app_history_load_error()}
        action={<Button size="sm" onClick={onRetry}>{m.employer_workspace_retry()}</Button>}
      >
        {getApiErrorMessage(error, m.employer_workspace_try_again())}
      </Alert>
    )
  }
  if (!items.length) return <p className="m-0 text-[13px] text-fg-faint">{m.employer_workspace_app_history_empty()}</p>

  return (
    <Timeline
      items={[...items].reverse().map((item, index) => {
        const fromLabel = RECRUITER_APPLICATION_STATUS_LABELS[item.from_status]
        const toLabel = RECRUITER_APPLICATION_STATUS_LABELS[item.to_status] || item.to_status
        const notice = noticeText(item.candidate_notice)
        const title = fromLabel ? `${fromLabel} → ${toLabel}` : toLabel
        return {
          key: `${item.created_at}-${item.to_status}-${index}`,
          tone: item.reverted_at ? undefined : APPLICATION_STATUS_TONES[item.to_status],
          title: item.reverted_at ? <s className="text-fg-faint">{title}</s> : title,
          time: `${formatDateTime(item.created_at)} · ${item.changed_by_name || m.employer_workspace_app_system()}`,
          description: (notice || item.note) && (
            <>
              {notice && <span className={`text-xs font-semibold ${NOTICE_TONES[item.candidate_notice.state] || 'text-fg-faint'}`}>{notice}</span>}
              {item.note && <p className="m-0 mt-1 rounded-lg bg-subtle p-2 text-xs text-fg-muted">{item.note}</p>}
            </>
          ),
        }
      })}
    />
  )
}
