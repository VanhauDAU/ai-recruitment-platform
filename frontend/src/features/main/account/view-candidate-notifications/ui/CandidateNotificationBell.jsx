import { BellIcon, CheckCheckIcon, SettingsIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { candidateNotificationVisual } from '@/entities/notification/candidate-notification'
import { NotificationListItem, NotificationSoundToggle } from '@/entities/notification/notification'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { useNow } from '@/shared/hooks/use-now'
import { formatClockTime, formatRelativeDay, formatTimeAgo, localDayKey } from '@/shared/lib/date-time'
import { Button, buttonClass, CountBadge, Popover, Sheet, SkeletonText } from '@/shared/ui/core'
import LineIcon from '@/shared/ui/icons/LineIcon'
import useCandidateNotifications from '../model/use-candidate-notifications'

const NOTIFICATION_SETTINGS_PATH = '/tai-khoan/cai-dat-nhan-email'
const HOUR_MS = 36e5

function PanelTitle({ unreadCount }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap text-base font-bold text-slate-800">
      {m.candidate_notifications_title()}
      {unreadCount > 0 && (
        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">{m.candidate_notifications_new({ count: unreadCount })}</span>
      )}
    </span>
  )
}

function MarkAllButton({ notifications, iconOnly = false }) {
  if (notifications.unreadCount === 0) return null
  const label = m.candidate_notifications_mark_all()
  return (
    <Button
      variant="ghost"
      size="sm"
      icon={<CheckCheckIcon aria-hidden />}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      loading={notifications.markingAll}
      onClick={notifications.markAllRead}
      className="whitespace-nowrap !text-[var(--brand-primary)]"
    >
      {!iconOnly && label}
    </Button>
  )
}

function SettingsIconLink({ onClick }) {
  const label = m.candidate_notifications_settings()
  return (
    <Link to={NOTIFICATION_SETTINGS_PATH} onClick={onClick} aria-label={label} title={label} className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })}>
      <SettingsIcon aria-hidden />
    </Link>
  )
}

/** Mốc giờ trong nhóm ngày: trong vài giờ gần đây ghi "x phút trước", còn lại chỉ ghi giờ (ngày đã ở tiêu đề nhóm). */
function timeLabel(value, now) {
  return now - new Date(value).getTime() < 6 * HOUR_MS ? formatTimeAgo(value, now) : formatClockTime(value)
}

function groupByDay(items) {
  const groups = []
  for (const item of items) {
    const key = localDayKey(item.delivered_at)
    const last = groups.at(-1)
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, label: formatRelativeDay(item.delivered_at), items: [item] })
  }
  return groups
}

function NotificationList({ notifications, mobile, onOpen, emptyHint }) {
  const { items, isPending, isError } = notifications
  const now = useNow()
  if (isPending) return <div className="p-4"><SkeletonText avatar lines={3} /></div>
  if (isError) return <p className="p-5 text-center text-xs text-red-600">{m.candidate_notifications_error()}</p>
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
          <BellIcon aria-hidden />
        </span>
        <p className="mt-3 text-sm font-semibold text-slate-800">{m.candidate_notifications_empty()}</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{emptyHint ?? m.candidate_notifications_empty_hint()}</p>
      </div>
    )
  }
  return groupByDay(items).map((group) => (
    <section key={group.key} aria-label={group.label}>
      <h3 className="sticky top-0 z-[1] m-0 border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {group.label}
      </h3>
      {group.items.map((item) => {
        const { tone, icon } = candidateNotificationVisual(item.event_type)
        return (
          <NotificationListItem
            key={item.public_id}
            item={item}
            tone={tone}
            icon={icon}
            time={item.delivered_at}
            timeLabel={timeLabel(item.delivered_at, now)}
            compact={!mobile}
            emphasizeUnread
            onOpen={onOpen}
          />
        )
      })}
    </section>
  ))
}

/**
 * Danh sách thông báo nhúng thẳng trong trang (tab Thông báo của ProCV Connect trên mobile).
 * `notifications` lấy từ `useCandidateNotifications({ open: true })` do trang giữ để badge và
 * danh sách dùng chung một lần đăng ký realtime. `label`: nhãn phạm vi (icon + chữ) ở đầu danh sách.
 */
export function CandidateNotificationFeed({ notifications, emptyHint, label }) {
  return (
    <section className="flex min-h-0 flex-col">
      {/* Tiêu đề "Thông báo" đã nằm ở thanh trên của trang; ở đây chỉ còn số mới và thao tác. */}
      <div className="flex min-h-12 items-center justify-between gap-2 px-4 py-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          {label && (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary-hover)]">
              {label}
            </span>
          )}
          {notifications.unreadCount > 0 && (
            <span className="text-xs text-slate-500">{m.candidate_notifications_new({ count: notifications.unreadCount })}</span>
          )}
        </span>
        <div className="flex items-center gap-1">
          <MarkAllButton notifications={notifications} iconOnly />
          <NotificationSoundToggle />
          <SettingsIconLink />
        </div>
      </div>
      <div className="border-t border-gray-100">
        <NotificationList notifications={notifications} mobile emptyHint={emptyHint} onOpen={(item) => notifications.markRead(item)} />
      </div>
    </section>
  )
}

/** Chuông thông báo ứng viên: popover trên desktop, tấm trượt từ đáy trên mobile. */
export default function CandidateNotificationBell() {
  const [open, setOpen] = useState(false)
  const mobile = useMediaQuery('(max-width: 767.98px)')
  const notifications = useCandidateNotifications({ open })
  const close = () => setOpen(false)
  const handleOpenItem = (item) => {
    notifications.markRead(item)
    close()
  }

  const button = (
    <button
      type="button"
      aria-label={m.candidate_notifications_open()}
      aria-expanded={mobile ? open : undefined}
      onClick={mobile ? () => setOpen(true) : undefined}
      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[22px] transition hover:bg-slate-100 hover:text-[var(--brand-primary)] active:scale-95 ${
        open ? 'bg-slate-100 text-[var(--brand-primary)]' : 'text-slate-700'
      }`}
    >
      <LineIcon name="bell" strokeWidth={1.8} />
    </button>
  )
  // Số chưa đọc đặt cạnh nút (không bọc nút) để Popover gắn thẳng vào nút bấm.
  const withCount = (control) => (
    <span className="relative inline-flex">
      {control}
      <CountBadge
        count={notifications.unreadCount}
        className="pointer-events-none absolute right-1.5 top-1.5 h-[14px] min-w-[14px] translate-x-1/2 -translate-y-1/2 !px-1 text-xs shadow-[0_0_0_1px_#fff]"
      />
    </span>
  )

  const actions = (
    <>
      <NotificationSoundToggle />
      <SettingsIconLink onClick={close} />
    </>
  )

  if (mobile) {
    return (
      <>
        {withCount(button)}
        <Sheet side="bottom" flush
          open={open}
          onClose={close}
          title={<PanelTitle unreadCount={notifications.unreadCount} />}
          actions={<><MarkAllButton notifications={notifications} iconOnly />{actions}</>}
        >
          <NotificationList notifications={notifications} mobile onOpen={handleOpenItem} />
        </Sheet>
      </>
    )
  }

  const panel = (
    <div className="w-[400px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-white">
      <div className="flex items-center justify-between gap-2 py-2.5 pl-4 pr-2">
        <PanelTitle unreadCount={notifications.unreadCount} />
        <div className="flex items-center gap-1">{actions}</div>
      </div>
      <div className="max-h-[440px] overflow-y-auto overscroll-contain border-t border-slate-100">
        <NotificationList notifications={notifications} onOpen={handleOpenItem} />
      </div>
      {notifications.unreadCount > 0 && (
        <div className="flex justify-center border-t border-slate-100 p-1.5">
          <MarkAllButton notifications={notifications} />
        </div>
      )}
    </div>
  )

  return withCount(
    <Popover open={open} onOpenChange={setOpen} align="end" sideOffset={10} width="auto" flush trigger={button}>
      {panel}
    </Popover>,
  )
}
