import { useQuery } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, getCampaignActivities } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { formatClockTime, formatRelativeDay } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { EmptyState, Pagination, QueryState, SkeletonText, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { FilterChips, Panel } from '@/shared/ui/layout'
import { activityLink, activityText, groupByDay, readableReason, statusLabel } from './activity-format'

const PAGE_SIZE = 20
const GROUPS = [
  { value: '', label: () => m.employer_campaign_activity_group_all() },
  { value: 'campaign', label: () => m.employer_campaign_activity_group_campaign() },
  { value: 'job', label: () => m.employer_campaign_activity_group_job() },
  { value: 'application', label: () => m.employer_campaign_activity_group_application() },
]
// Cùng nội dung dòng thời gian: trạng thái "từ → đến" (hoặc trạng thái mới), hạn mới, lý do, người làm.
function activityStatusText({ group, metadata = {} }) {
  if (metadata.from_status !== undefined || metadata.to_status !== undefined) {
    return `${statusLabel(group, metadata.from_status, { initial: true })} → ${statusLabel(group, metadata.to_status)}`
  }
  return metadata.status ? statusLabel(group, metadata.status) : ''
}
const EXPORT_COLUMNS = [
  { key: 'occurred_at', label: m.employer_campaign_activity_csv_time() },
  { label: m.employer_campaign_activity_csv_event(), value: (activity) => activity.event_label || activity.event_type || m.employer_campaign_activity_fallback() },
  { label: m.employer_campaign_activity_csv_subject(), value: activityText },
  { label: m.employer_campaign_activity_status(), value: activityStatusText },
  { label: m.employer_campaign_activity_new_deadline(), value: (activity) => activity.metadata?.deadline },
  { label: m.employer_workspace_block_reason(), value: (activity) => readableReason(activity.metadata?.reason) },
  { label: m.employer_campaign_activity_csv_actor(), value: (activity) => activity.actor_name?.trim() || m.employer_campaign_activity_system() },
]
const DOTS = { campaign: 'bg-progress', job: 'bg-info', application: 'bg-success' }

// Dòng phụ ngắn: đổi trạng thái, hạn mới, lý do và người thực hiện.
function ActivityDetails({ activity }) {
  const metadata = activity.metadata || {}
  const reason = readableReason(metadata.reason)
  const actor = activity.actor_name?.trim() || m.employer_campaign_activity_system()
  const moved = metadata.from_status !== undefined || metadata.to_status !== undefined
  const from = statusLabel(activity.group, metadata.from_status, { initial: true })
  const to = statusLabel(activity.group, metadata.to_status)
  return (
    <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-fg-subtle">
      {moved && (
        <span aria-label={m.employer_campaign_activity_move_aria({ from, to })}>
          {from} <span aria-hidden>→</span> <strong className="font-medium text-fg-muted">{to}</strong>
        </span>
      )}
      {metadata.status && !moved && (
        <span>{m.employer_campaign_activity_status()} <strong className="font-medium text-fg-muted">{statusLabel(activity.group, metadata.status)}</strong></span>
      )}
      {metadata.deadline && (
        <span>{m.employer_campaign_activity_new_deadline()} <strong className="font-medium text-fg-muted">{formatDate(metadata.deadline)}</strong></span>
      )}
      {reason && <span className="text-warning">{reason}</span>}
      <span>{m.employer_campaign_activity_by({ actor })}</span>
    </p>
  )
}

function ActivityItem({ activity, publicId }) {
  const description = activityText(activity)
  const link = activityLink(publicId, activity)
  return (
    <li className="relative grid grid-cols-[44px_12px_minmax(0,1fr)] gap-x-2.5 py-1.5 before:absolute before:inset-y-0 before:left-[59px] before:w-px before:bg-line first:before:top-3.5 last:before:bottom-[calc(100%-14px)]">
      <time className="pt-px text-xs text-fg-subtle tabular-nums" dateTime={activity.occurred_at || undefined}>{formatClockTime(activity.occurred_at)}</time>
      <span aria-hidden className={`relative z-[1] mt-1.5 size-2.5 rounded-full ring-3 ring-surface ${DOTS[activity.group] || 'bg-fg-faint'}`} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-fg">
          <strong className="font-semibold">{activity.event_label || activity.event_type || m.employer_campaign_activity_fallback()}</strong>
          {description && (link
            ? <TextLink to={link} className="break-words">{description}</TextLink>
            : <span className="break-words text-fg-muted">{description}</span>)}
        </p>
        <ActivityDetails activity={activity} />
      </div>
    </li>
  )
}

/** Tab Lịch sử hoạt động: dòng thời gian theo ngày, lọc theo nhóm (chiến dịch, tin, ứng viên). */
export default function CampaignActivityPanel({ publicId }) {
  const [group, setGroup] = useState('')
  const [page, setPage] = useState(1)
  const params = { page, ...(group ? { group } : {}) }
  const query = useQuery({ queryKey: campaignKeys.activities(publicId, params), queryFn: () => getCampaignActivities(publicId, params) })

  return (
    <Panel
      title={m.employer_campaign_activity_title()}
      actions={(
        <>
          <FilterChips
            ariaLabel={m.employer_campaign_activity_filter_aria()}
            value={group}
            onChange={(value) => {
              setGroup(value)
              setPage(1)
            }}
            items={GROUPS.map((item) => ({ value: item.value, label: item.label() }))}
          />
          <DataActions
            rows={query.data?.results}
            columns={EXPORT_COLUMNS}
            filename={`hoat-dong-chien-dich-trang-${page}`}
            exportLabel={m.employer_campaign_activity_export_scope({ count: query.data?.results?.length || 0, page })}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        </>
      )}
    >
      <QueryState
        query={query}
        skeleton={<SkeletonText lines={6} label={m.employer_campaign_activity_loading()} />}
        errorTitle={m.employer_campaign_activity_load_error()}
        empty={<EmptyState compact icon={<History />} title={m.employer_campaign_activity_empty()} />}
      >
        {(data) => (
          <div className="flex flex-col gap-4">
            {groupByDay(data.results).map((day) => (
              <section key={day.key} data-testid={`activity-day-${day.key}`}>
                <h3 className="flex items-baseline gap-2 py-1 text-[13px] font-semibold text-fg">
                  {formatRelativeDay(day.occurredAt)}
                  <span className="text-xs font-normal text-fg-subtle">{m.employer_campaign_activity_count({ count: day.activities.length })}</span>
                </h3>
                <ol>
                  {day.activities.map((activity) => <ActivityItem key={activity.id} activity={activity} publicId={publicId} />)}
                </ol>
              </section>
            ))}
            {data.count > PAGE_SIZE && (
              <div className="border-t border-line pt-3">
                <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onChange={setPage} />
              </div>
            )}
          </div>
        )}
      </QueryState>
    </Panel>
  )
}
