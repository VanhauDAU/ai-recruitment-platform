import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BellRingIcon, CheckCheckIcon, CheckIcon } from 'lucide-react'
import {
  employerNotificationKeys,
  employerNotificationOpensInNewTab,
  employerNotificationTone,
  getEmployerNotifications,
  markAllEmployerNotificationsRead,
  markEmployerNotificationRead,
} from '@/entities/notification/employer-notification'
import { m } from '@/shared/config/i18n'
import { useNow } from '@/shared/hooks/use-now'
import { formatTimeAgo } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, IconButton, QueryState, Segmented } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { ALL, EMPLOYER_EVENT_CATEGORIES, EVENT_CATEGORY_BY_VALUE, EVENT_ICONS, eventCategory } from '../model/event-filters'
import useEventFeed from '../model/use-event-feed'
import useSystemAnnouncements from '../model/use-system-announcements'
import {
  CategoryNav,
  EventDayGroups,
  EventRow,
  FeedPage,
  FeedPagination,
  FeedToolbar,
  FeedSkeleton,
} from './EventFeed'
import { AnnouncementHistory, PinnedAnnouncements } from './SystemAnnouncements'

const FILTER_KEYS = ['category', 'unread']
// Admin announcements live beside the event groups as their own "System" group.
const SYSTEM = 'system'
const NAV_ITEMS = [
  ...EMPLOYER_EVENT_CATEGORIES,
  { value: SYSTEM, countKey: SYSTEM, icon: BellRingIcon, label: m.employer_workspace_event_category_system() },
]
const EXPORT_COLUMNS = [
  { key: 'created_at', label: m.employer_workspace_csv_time() },
  { label: m.employer_workspace_csv_category(), value: (item) => eventCategory(item.category).label },
  { key: 'title', label: m.employer_workspace_notifications_csv_title() },
  { key: 'message', label: m.employer_workspace_notifications_csv_message() },
  { key: 'is_read', label: m.employer_workspace_notifications_csv_read() },
]
// Segmented needs a non-empty value for "all"; the URL keeps no `unread` param for it.
const VIEW_OPTIONS = [
  { value: ALL, label: m.employer_workspace_event_category_all() },
  { value: 'true', label: m.employer_workspace_notifications_unread_only() },
]

export default function EmployerNotificationCenter() {
  const now = useNow()
  const queryClient = useQueryClient()
  const { list, query } = useEventFeed({
    filterKeys: FILTER_KEYS,
    queryKey: employerNotificationKeys.feed,
    fetchPage: getEmployerNotifications,
  })
  const announcements = useSystemAnnouncements()
  // The bell badge, its preview and this page all read the same cache.
  const invalidate = () => queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all })
  const readMutation = useMutation({ mutationFn: markEmployerNotificationRead, onSuccess: invalidate })
  const readAllMutation = useMutation({ mutationFn: markAllEmployerNotificationsRead, onSuccess: invalidate })

  const { filters } = list
  const page = query.data
  const unreadCounts = page?.unread_counts
  const unreadTotal = unreadCounts?.all || 0
  const unreadOnly = filters.unread === 'true'
  const showSystem = filters.category === SYSTEM
  const feedQuery = showSystem ? announcements.query : query
  const latest = !list.hasFilters && list.page === 1 && page?.results?.[0]?.created_at
  const markRead = (item) => !item.is_read && readMutation.mutate(item.public_id)
  const clearButton = list.hasFilters && <Button variant="ghost" size="sm" onClick={list.clear}>{m.employer_workspace_clear_filters()}</Button>
  const pinned = !list.hasFilters && list.page === 1 && <PinnedAnnouncements items={announcements.live} />

  return (
    <FeedPage
      header={{
        title: m.employer_workspace_title_notifications(),
        help: [m.employer_page_help_notifications_1(), m.employer_page_help_notifications_2()],
        description: m.employer_workspace_notifications_hero_hint(),
        meta: unreadCounts && (
          <>
            <span><strong className="font-semibold text-fg">{formatNumber(unreadTotal)}</strong> {m.employer_workspace_notifications_unread_unit()}</span>
            {latest && <span>{m.employer_workspace_feed_latest({ time: formatTimeAgo(latest, now, { inSentence: true }) })}</span>}
          </>
        ),
        actions: (
          <Button
            icon={<CheckCheckIcon aria-hidden />}
            loading={readAllMutation.isPending}
            disabled={!unreadTotal}
            onClick={() => readAllMutation.mutate()}
          >
            {m.employer_workspace_notifications_mark_all_read()}
          </Button>
        ),
      }}
      nav={(
        <CategoryNav
          items={NAV_ITEMS}
          value={filters.category}
          counts={unreadCounts && { ...unreadCounts, [SYSTEM]: announcements.live.length }}
          onChange={(category) => list.set({ category })}
        />
      )}
    >
      <FeedToolbar title={showSystem ? m.employer_workspace_event_category_system() : (EVENT_CATEGORY_BY_VALUE[filters.category] || EVENT_CATEGORY_BY_VALUE['']).label}>
        {clearButton}
        {!showSystem && (
          <Segmented
            size="sm"
            aria-label={m.employer_workspace_notifications_view_aria()}
            value={unreadOnly ? 'true' : ALL}
            options={VIEW_OPTIONS}
            onChange={(unread) => list.set({ unread: unread === ALL ? '' : unread })}
          />
        )}
        <DataActions
          rows={page?.results}
          columns={EXPORT_COLUMNS}
          filename={`thong-bao-trang-${list.page}`}
          exportLabel={m.employer_workspace_export_scope({ count: page?.results?.length || 0, page: list.page })}
          onRefresh={() => feedQuery.refetch()}
          refreshing={feedQuery.isFetching}
          allowExport={!showSystem}
          allowPrint={!showSystem}
        />
      </FeedToolbar>
      <div aria-busy={feedQuery.isFetching} className={feedQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
        <QueryState
          query={feedQuery}
          skeleton={<FeedSkeleton />}
          errorTitle={m.employer_workspace_notifications_load_error()}
          empty={showSystem ? <EmptyState compact title={m.employer_workspace_announcements_empty()} /> : (
            <>
              {pinned}
              <EmptyState
                compact
                title={unreadOnly
                  ? m.employer_workspace_notifications_all_read()
                  : list.hasFilters ? m.employer_workspace_notifications_empty_filtered() : m.employer_workspace_notifications_empty()}
                action={clearButton}
              />
            </>
          )}
        >
          {(data) => (showSystem ? <AnnouncementHistory items={data} /> : (
            <>
              {pinned}
              <EventDayGroups
                items={data.results}
                timeOf={(item) => item.created_at}
                renderRow={(item) => (
                  <EventRow
                    icon={EVENT_ICONS[item.event_type] || eventCategory(item.category).icon}
                    severity={employerNotificationTone(item.event_type)}
                    title={item.title}
                    to={item.action_path}
                    newTab={employerNotificationOpensInNewTab(item.event_type)}
                    onOpen={() => markRead(item)}
                    message={item.message}
                    meta={<span>{eventCategory(item.category).label}</span>}
                    unread={!item.is_read}
                    time={item.created_at}
                    actions={!item.is_read && (
                      <IconButton
                        size="sm"
                        label={m.employer_workspace_notifications_mark_read()}
                        disabled={readMutation.isPending && readMutation.variables === item.public_id}
                        onClick={() => markRead(item)}
                      >
                        <CheckIcon aria-hidden />
                      </IconButton>
                    )}
                  />
                )}
              />
              <FeedPagination page={list.page} total={data.count} onChange={list.setPage} />
            </>
          ))}
        </QueryState>
      </div>
    </FeedPage>
  )
}
