import { Fragment } from 'react'
import { m } from '@/shared/config/i18n'
import { useNow } from '@/shared/hooks/use-now'
import { cx } from '@/shared/lib/cx'
import {
  formatClockTime,
  formatDateTime,
  formatRelativeDay,
  formatTimeAgo,
  localDayKey,
} from '@/shared/lib/date-time'
import { Pagination, SkeletonText, TextLink } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'
import { EMPLOYER_EVENT_CATEGORIES } from '../model/event-filters'
import { EVENT_FEED_PAGE_SIZE } from '../model/use-event-feed'
import './event-feed.css'

export function FeedSkeleton() {
  return <div className="p-4"><SkeletonText avatar lines={3} /></div>
}

/**
 * Khuôn trang thông báo/nhật ký: đầu trang, cột lọc nhóm bên trái (desktop) hoặc dải cuộn
 * ngang (mobile), và một Panel chứa danh sách.
 */
export function FeedPage({ header, nav, aside, children }) {
  return (
    <Page>
      <PageHeader {...header} />
      <div className="grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4">
          {nav}
          {aside}
        </div>
        <Panel flush>{children}</Panel>
      </div>
    </Page>
  )
}

/** Nhóm sự kiện; nhóm đang chọn lọc danh sách. `items`: `{ value, countKey, icon, label }`. */
export function CategoryNav({ value, counts, onChange, items = EMPLOYER_EVENT_CATEGORIES }) {
  return (
    <div
      role="group"
      aria-label={m.employer_workspace_event_category_aria()}
      className="ef-nav -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible"
    >
      {items.map((item) => {
        const Icon = item.icon
        const count = counts?.[item.countKey]
        const active = value === item.value
        return (
          <button
            key={item.countKey}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cx(
              'flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-left text-[13px] font-medium',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
              active
                ? 'border-brand bg-brand-soft text-brand-strong'
                : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg lg:border-transparent lg:bg-transparent lg:hover:bg-subtle',
            )}
          >
            <Icon aria-hidden className={cx('size-4 shrink-0', !active && 'text-fg-faint')} />
            <span className="whitespace-nowrap">{item.label}</span>
            <span className={cx('ml-auto min-w-4 text-right text-xs tabular-nums', !count && 'text-fg-faint')}>{count ?? ''}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Đầu Panel danh sách: tên nhóm đang mở bên trái, công cụ lọc bên phải. */
export function FeedToolbar({ title, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
      <h2 className="m-0 text-[15px] font-semibold text-fg">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/** Nhãn ngày nhỏ ("Hôm nay", "Hôm qua", thứ) trên một nhóm dòng. */
export function DayLabel({ children }) {
  return <h3 className="m-0 px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-fg-faint">{children}</h3>
}

/** Dòng nhóm theo ngày. */
export function EventDayGroups({ items, timeOf, renderRow }) {
  const groups = []
  items.forEach((item) => {
    const day = localDayKey(timeOf(item))
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] })
    groups.at(-1).items.push(item)
  })
  return groups.map((group) => (
    <section key={group.day} className="border-b border-line pb-1 last:border-b-0">
      <DayLabel>{formatRelativeDay(timeOf(group.items[0]))}</DayLabel>
      {group.items.map((item) => <Fragment key={item.public_id}>{renderRow(item)}</Fragment>)}
    </section>
  ))
}

const SEVERITY_DOTS = { warning: 'bg-warning', danger: 'bg-danger' }

function EventTime({ time }) {
  const now = useNow()
  const today = localDayKey(time) === localDayKey(now)
  return (
    <time dateTime={time} title={formatDateTime(time)} className="whitespace-nowrap text-xs tabular-nums text-fg-subtle">
      {today ? formatTimeAgo(time, now) : formatClockTime(time)}
    </time>
  )
}

/**
 * Một sự kiện tông trung tính: icon việc đã xảy ra (chấm màu khi cần chú ý), tiêu đề dẫn tới
 * trang xử lý (bấm cả dòng; `newTab` mở tab mới), nội dung, dòng phụ; bên phải là giờ hoặc
 * `side` và `actions`.
 */
export function EventRow({ icon: Icon, severity, eyebrow, title, to, newTab = false, onOpen, message, meta, unread = false, time, side, actions }) {
  return (
    <article className="relative flex gap-3 px-4 py-2.5 hover:bg-subtle">
      <span aria-hidden className="relative grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-fg-muted">
        <Icon className="size-4" />
        {SEVERITY_DOTS[severity] && <span className={cx('absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-surface', SEVERITY_DOTS[severity])} />}
      </span>
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="m-0 text-xs font-semibold text-fg-subtle">{eyebrow}</p>}
        <div className="flex items-start gap-2">
          {to
            ? (
              <TextLink quiet to={to} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })} onClick={() => onOpen?.()} className={cx('min-w-0 text-sm after:absolute after:inset-0', unread ? 'font-semibold' : 'font-medium')}>
                {title}
              </TextLink>
            )
            : <p className={cx('m-0 min-w-0 text-sm text-fg', unread ? 'font-semibold' : 'font-medium')}>{title}</p>}
          {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" role="img" aria-label={m.ui_notification_unread()} />}
        </div>
        {message && <p className="m-0 mt-0.5 line-clamp-2 text-[13px] text-fg-muted">{message}</p>}
        {meta && <p className="m-0 mt-1 flex flex-wrap gap-x-3 text-xs text-fg-subtle">{meta}</p>}
      </div>
      <div className="relative z-10 flex shrink-0 flex-col items-end gap-1">
        {time && <EventTime time={time} />}
        {side}
        {actions}
      </div>
    </article>
  )
}

/** Phân trang dưới danh sách. */
export function FeedPagination({ page, total, onChange }) {
  if (!total) return null
  return (
    <div className="border-t border-line px-4 py-3">
      <Pagination page={page} pageSize={EVENT_FEED_PAGE_SIZE} total={total} onChange={onChange} />
    </div>
  )
}
