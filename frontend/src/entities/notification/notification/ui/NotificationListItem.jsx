import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'

const TONE_STYLES = {
  success: ['bg-emerald-50 text-emerald-600', CircleCheckIcon],
  warning: ['bg-amber-50 text-amber-600', CircleAlertIcon],
  danger: ['bg-red-50 text-red-600', CircleAlertIcon],
  info: ['bg-sky-50 text-sky-600', InfoIcon],
}

/**
 * One inbox row shared by the employer and candidate notification centers.
 * `icon` overrides the tone's default glyph; `timeLabel` overrides the full date-time;
 * `emphasizeUnread` tints unread rows and dims read titles so the two read apart at a glance.
 * `newTab` opens the target in a new browser tab.
 */
export default function NotificationListItem({ item, tone = 'info', icon, time, timeLabel, compact = false, emphasizeUnread = false, newTab = false, onOpen }) {
  const [toneClass, ToneIcon] = TONE_STYLES[tone] || TONE_STYLES.info
  const Icon = icon || ToneIcon
  const unread = !item.is_read
  const titleClass = emphasizeUnread && !unread ? 'font-semibold text-slate-600' : 'font-bold text-slate-800'
  const content = (
    <div className={`flex gap-3 ${compact ? 'p-3' : 'p-4'}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${toneClass}`}>
        <Icon aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <strong className={`text-sm ${titleClass}`}>{item.title}</strong>
          {unread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--brand-primary)]" aria-label={m.ui_notification_unread()} />}
        </div>
        {item.message && <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{item.message}</p>}
        <time className="mt-1.5 block text-[11px] font-medium text-slate-400" dateTime={time}>
          {timeLabel ?? formatDateTime(time)}
        </time>
      </div>
    </div>
  )
  const tint = emphasizeUnread && unread ? '!bg-[var(--brand-primary-soft)]' : ''
  if (!item.action_path) return <div className={tint}>{content}</div>
  return (
    <Link
      to={item.action_path}
      {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}
      onClick={() => onOpen?.(item)}
      className={`block border-b border-slate-100 no-underline transition hover:bg-slate-50 last:border-b-0 ${tint}`}
    >
      {content}
    </Link>
  )
}
