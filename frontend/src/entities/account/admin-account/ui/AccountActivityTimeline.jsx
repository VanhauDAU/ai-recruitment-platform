import { BriefcaseIcon, Building2Icon, FileCheckIcon, ShieldIcon, UserIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatClockTime, formatDateTime } from '@/shared/lib/date-time'
import { Alert, Button, EmptyState, LoadingState, SkeletonBlock } from '@/shared/ui/core'
import { FilterChips } from '@/shared/ui/layout'
import {
  ACTIVITY_ACTOR_LABELS,
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_LABELS,
  groupActivityByDay,
  parseActivityCategory,
} from '../model/activity-timeline'
import useAccountActivity from '../model/use-account-activity'
import './account-activity-timeline.css'

const CATEGORY_ICONS = {
  security: <ShieldIcon />,
  account: <UserIcon />,
  verification: <FileCheckIcon />,
  company: <Building2Icon />,
  recruitment: <BriefcaseIcon />,
}

function EntryDetails({ details }) {
  if (!details?.length) return null
  return (
    <details className="activity-entry__details">
      <summary>{m.admin_activity_details()}</summary>
      <dl>
        {details.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.type === 'datetime' ? formatDateTime(item.value) : item.value}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

function ActivityEntry({ entry }) {
  const actor = entry.actor || {}
  return (
    <li className={`activity-entry activity-entry--${entry.tone}`}>
      <time className="activity-entry__time" dateTime={entry.occurred_at} title={formatDateTime(entry.occurred_at)}>
        {formatClockTime(entry.occurred_at)}
      </time>
      <span className={`activity-entry__dot activity-entry__dot--${entry.category}`} aria-hidden="true">
        {CATEGORY_ICONS[entry.category]}
      </span>
      <div className="activity-entry__main">
        <div className="activity-entry__head">
          <strong>{entry.title}</strong>
          <span className="activity-entry__category">{ACTIVITY_CATEGORY_LABELS[entry.category]}</span>
        </div>
        {entry.summary && <p className="activity-entry__summary">{entry.summary}</p>}
        <p className="activity-entry__actor">
          <span className={`activity-entry__badge activity-entry__badge--${actor.type}`}>
            {ACTIVITY_ACTOR_LABELS[actor.type] || ACTIVITY_ACTOR_LABELS.system}
          </span>
          {actor.type === 'admin' || actor.type === 'member' ? <span>{actor.label}</span> : null}
        </p>
        <EntryDetails details={entry.details} />
      </div>
    </li>
  )
}

/**
 * Account activity grouped by day, newest first, filterable by category.
 * `compact` shows the latest entries only (overview, quick view) without
 * filters or paging.
 */
export default function AccountActivityTimeline({ compact = false, limit, publicId }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = compact ? '' : parseActivityCategory(searchParams.get('activity_category'))
  const activity = useAccountActivity(publicId, { category, limit: limit || (compact ? 5 : 30) })
  const groups = useMemo(() => groupActivityByDay(activity.entries), [activity.entries])

  const selectCategory = (next) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (next) params.set('activity_category', next)
      else params.delete('activity_category')
      return params
    }, { replace: true })
  }

  return (
    <section className={`activity-timeline${compact ? ' activity-timeline--compact' : ''}`} aria-label={m.admin_activity_title()}>
      {!compact && (
        <FilterChips
          ariaLabel={m.admin_activity_filter_label()}
          value={category}
          onChange={selectCategory}
          items={[{ key: '', label: m.admin_activity_all() }, ...ACTIVITY_CATEGORIES].map((item) => ({
            value: item.key,
            label: item.label,
            count: activity.counts ? activity.counts[item.key || 'all'] ?? 0 : undefined,
          }))}
        />
      )}
      {activity.isLoading && <LoadingState delay={600} fallback={<SkeletonBlock title={false} rows={compact ? 3 : 6} />} />}
      {activity.isError && (
        <Alert
          tone="danger"
          title={getApiErrorMessage(activity.error, m.admin_activity_load_failed())}
          action={<Button size="sm" onClick={() => activity.refetch()}>{m.common_retry()}</Button>}
        />
      )}
      {activity.isSuccess && groups.length === 0 && (
        <EmptyState compact title={category ? m.admin_activity_empty_category() : m.admin_activity_empty()} />
      )}
      {groups.map((group) => (
        <section className="activity-day" key={group.key} aria-label={group.label}>
          <h3 className="activity-day__label">
            {group.label}
            <span>{m.admin_activity_day_count({ count: group.entries.length })}</span>
          </h3>
          <ol className="activity-day__list">
            {group.entries.map((entry) => <ActivityEntry entry={entry} key={entry.id} />)}
          </ol>
        </section>
      ))}
      {!compact && activity.hasNextPage && (
        <Button
          block
          className="activity-timeline__more"
          loading={activity.isFetchingNextPage}
          onClick={() => activity.fetchNextPage()}
        >
          {activity.isFetchingNextPage ? m.admin_activity_loading_more() : m.admin_activity_load_more()}
        </Button>
      )}
    </section>
  )
}
