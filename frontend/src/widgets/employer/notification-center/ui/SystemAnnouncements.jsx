import {
  BadgeCheckIcon,
  BellRingIcon,
  InfoIcon,
  LockIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TriangleAlertIcon,
  WrenchIcon,
} from 'lucide-react'
import { normalizeAnnouncementUrl } from '@/entities/content/announcement'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, TextLink } from '@/shared/ui/core'
import { DayLabel, EventRow } from './EventFeed'

// Admin-chosen icon of an announcement.
const ICONS = {
  'alert-triangle': TriangleAlertIcon,
  bell: BellRingIcon,
  'check-circle': BadgeCheckIcon,
  info: InfoIcon,
  lock: LockIcon,
  megaphone: MegaphoneIcon,
  shield: ShieldCheckIcon,
  sparkles: SparklesIcon,
  wrench: WrenchIcon,
}
// Same rule as events: only what needs attention carries color.
const KIND_SEVERITY = { critical: 'danger', security: 'danger', compliance: 'warning', warning: 'warning', maintenance: 'warning' }
const KIND_LABELS = {
  critical: m.employer_workspace_announcement_kind_critical(),
  security: m.employer_workspace_announcement_kind_security(),
  compliance: m.employer_workspace_announcement_kind_compliance(),
  warning: m.employer_workspace_announcement_kind_warning(),
  maintenance: m.employer_workspace_announcement_kind_maintenance(),
  info: m.employer_workspace_announcement_kind_info(),
  success: m.employer_workspace_announcement_kind_success(),
  event: m.employer_workspace_announcement_kind_event(),
  feature: m.employer_workspace_announcement_kind_feature(),
}

function AnnouncementCta({ cta }) {
  const target = cta?.label && normalizeAnnouncementUrl(cta.url)
  if (!target) return null
  return target.external
    ? <TextLink href={target.url} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold">{cta.label}</TextLink>
    : <TextLink to={target.url} className="text-[13px] font-semibold">{cta.label}</TextLink>
}

/** One admin announcement: what kind it is, the message and its call to action. */
function AnnouncementRow({ item }) {
  return (
    <EventRow
      icon={ICONS[item.icon] || MegaphoneIcon}
      severity={KIND_SEVERITY[item.kind]}
      eyebrow={item.badge || KIND_LABELS[item.kind] || KIND_LABELS.info}
      title={item.message}
      meta={(
        <>
          {item.is_live
            ? <Badge tone="success">{m.employer_workspace_announcement_live()}</Badge>
            : <span>{m.employer_workspace_announcement_shown({ date: formatDateTime(item.shown_at) })}</span>}
          {item.is_live && item.ends_at && <span>{m.employer_workspace_announcement_until({ date: formatDateTime(item.ends_at) })}</span>}
        </>
      )}
      side={<AnnouncementCta cta={item.cta} />}
    />
  )
}

/** Live announcements pinned above the notifications of the "All" view. */
export function PinnedAnnouncements({ items }) {
  if (!items.length) return null
  return (
    <section aria-label={m.employer_workspace_announcements_title()} className="border-b border-line pb-1">
      <DayLabel>{m.employer_workspace_announcements_title()}</DayLabel>
      {items.map((item) => <AnnouncementRow key={item.public_id} item={item} />)}
    </section>
  )
}

/** The "System" group: every announcement of the last 90 days. */
export function AnnouncementHistory({ items }) {
  return (
    <div className="pb-1">
      <p className="m-0 px-4 pb-1 pt-3 text-[13px] text-fg-subtle">{m.employer_workspace_announcements_hint()}</p>
      {items.map((item) => <AnnouncementRow key={item.public_id} item={item} />)}
    </div>
  )
}
