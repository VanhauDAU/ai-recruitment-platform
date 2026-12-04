import { employerNotificationKeys, employerNotificationTone, getEmployerActivities } from '@/entities/notification/employer-notification'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, QueryState, Segmented } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { ALL, EMPLOYER_ACTIVITY_PERIODS, EVENT_CATEGORY_BY_VALUE, EVENT_ICONS, eventCategory } from '../model/event-filters'
import useEventFeed from '../model/use-event-feed'
import {
  CategoryNav,
  EventDayGroups,
  EventRow,
  FeedPage,
  FeedPagination,
  FeedToolbar,
  FeedSkeleton,
} from './EventFeed'

const FILTER_KEYS = ['category', 'days']
const EXPORT_COLUMNS = [
  { key: 'occurred_at', label: m.employer_workspace_csv_time() },
  { label: m.employer_workspace_csv_category(), value: (activity) => eventCategory(activity.category).label },
  { key: 'summary', label: m.employer_workspace_activity_csv_summary() },
  { key: 'actor_name', label: m.employer_workspace_activity_csv_actor() },
]
const dayFormatter = new Intl.DateTimeFormat(getIntlLocale(), { day: '2-digit', month: '2-digit' })
const formatDay = (value) => dayFormatter.format(new Date(`${value}T00:00:00`))

/** Cột số hoạt động 14 ngày qua (`daily_counts`); hôm nay mang màu thương hiệu. */
function ActivitySpark({ days }) {
  if (!days?.length) return null
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const peak = Math.max(...days.map((day) => day.count), 1)
  return (
    <div className="hidden rounded-xl border border-line bg-surface p-3 lg:block">
      <div role="img" aria-label={m.employer_workspace_activity_chart_aria({ total })} className="flex h-10 items-end gap-[3px]">
        {days.map((day, index) => (
          <span
            key={day.date}
            title={m.employer_workspace_activity_chart_day({ date: formatDay(day.date), count: day.count })}
            className={cx('min-h-[3px] flex-1 rounded-sm', index === days.length - 1 ? 'bg-brand' : day.count ? 'bg-line-strong' : 'bg-subtle')}
            style={{ height: `${Math.max(8, Math.round((day.count / peak) * 100))}%` }}
          />
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between text-[11px] tabular-nums text-fg-faint">
        <span>{formatDay(days[0].date)}</span>
        <span>{m.employer_workspace_activity_chart_title()}</span>
        <span>{formatDay(days.at(-1).date)}</span>
      </div>
    </div>
  )
}

export default function EmployerActivityFeed() {
  const { list, query } = useEventFeed({
    filterKeys: FILTER_KEYS,
    queryKey: employerNotificationKeys.activityList,
    fetchPage: getEmployerActivities,
  })
  const page = query.data
  const clearButton = list.hasFilters && <Button variant="ghost" size="sm" onClick={list.clear}>{m.employer_workspace_clear_filters()}</Button>

  return (
    <FeedPage
      header={{
        title: m.employer_workspace_title_activities(),
        help: [m.employer_page_help_activities_1(), m.employer_page_help_activities_2()],
        description: m.employer_workspace_activity_hero_hint(),
        meta: page && <span><strong className="font-semibold text-fg">{formatNumber(page.count || 0)}</strong> {m.employer_workspace_activity_unit()}</span>,
      }}
      nav={<CategoryNav value={list.filters.category} counts={page?.category_counts} onChange={(category) => list.set({ category })} />}
      aside={<ActivitySpark days={page?.daily_counts} />}
    >
      <FeedToolbar title={(EVENT_CATEGORY_BY_VALUE[list.filters.category] || EVENT_CATEGORY_BY_VALUE['']).label}>
        {clearButton}
        <Segmented
          size="sm"
          aria-label={m.employer_workspace_activity_period_aria()}
          value={list.filters.days || ALL}
          options={EMPLOYER_ACTIVITY_PERIODS}
          onChange={(days) => list.set({ days: days === ALL ? '' : days })}
        />
        <DataActions
          rows={page?.results}
          columns={EXPORT_COLUMNS}
          filename={`lich-su-hoat-dong-trang-${list.page}`}
          exportLabel={m.employer_workspace_export_scope({ count: page?.results?.length || 0, page: list.page })}
          onRefresh={() => query.refetch()}
          refreshing={query.isFetching}
        />
      </FeedToolbar>
      <div aria-busy={query.isFetching} className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
        <QueryState
          query={query}
          skeleton={<FeedSkeleton />}
          errorTitle={m.employer_workspace_activity_load_error()}
          empty={(
            <EmptyState
              compact
              title={list.hasFilters ? m.employer_workspace_activity_empty_filtered() : m.employer_workspace_activity_empty()}
              action={clearButton}
            />
          )}
        >
          {(data) => (
            <>
              <EventDayGroups
                items={data.results}
                timeOf={(activity) => activity.occurred_at}
                renderRow={(activity) => {
                  const category = eventCategory(activity.category)
                  return (
                    <EventRow
                      icon={EVENT_ICONS[activity.event_type] || category.icon}
                      severity={employerNotificationTone(activity.event_type)}
                      title={activity.summary}
                      to={activity.action_path}
                      meta={<><span>{category.label}</span><span>{activity.actor_name}</span></>}
                      time={activity.occurred_at}
                    />
                  )
                }}
              />
              <FeedPagination page={list.page} total={data.count} onChange={list.setPage} />
            </>
          )}
        </QueryState>
      </div>
    </FeedPage>
  )
}
