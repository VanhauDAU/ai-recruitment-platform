import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { BANNER_KIND_LABELS, bannerBackgroundStyle } from '@/entities/content/banner'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, IconButton, Switch } from '@/shared/ui/core'
import { SCHEDULE_TAGS } from '../model/banner-form'

function Thumbnail({ banner }) {
  const image = banner.image_url || banner.company?.cover_image_url
  if (image) return <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
  return <span className="block h-full w-full" style={bannerBackgroundStyle(banner.theme)} />
}

function scheduleText(banner) {
  if (!banner.starts_at && !banner.ends_at) return m.admin_banner_schedule_always()
  return `${banner.starts_at ? formatDateTime(banner.starts_at) : '…'} → ${banner.ends_at ? formatDateTime(banner.ends_at) : '…'}`
}

export default function BannerRow({ banner, index, total, busy, onEdit, onDelete, onMove, onToggle }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: banner.id })
  const state = SCHEDULE_TAGS[banner.schedule_state] || SCHEDULE_TAGS.off
  const name = banner.title || banner.company?.trade_name || banner.company?.company_name || '—'
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(
        'flex flex-wrap items-center gap-3 border-b border-line bg-surface px-2 py-2 last:border-b-0 sm:flex-nowrap sm:px-3',
        isDragging && 'relative z-10 opacity-60 shadow-overlay',
      )}
    >
      <IconButton size="sm" label={m.admin_banner_drag_item({ name })} className="cursor-grab touch-none" {...attributes} {...listeners}>
        <GripVerticalIcon aria-hidden />
      </IconButton>
      <span className="h-10 w-24 shrink-0 overflow-hidden rounded-md bg-subtle sm:h-12 sm:w-32"><Thumbnail banner={banner} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-subtle">
          <Badge>{BANNER_KIND_LABELS[banner.kind]?.() || banner.kind}</Badge>
          <Badge tone={state.tone}>{state.label()}</Badge>
          <span>{scheduleText(banner)}</span>
        </p>
      </div>
      <div className="ml-auto flex items-center gap-1">
        <Switch size="sm" checked={banner.is_active} disabled={busy} aria-label={m.admin_banner_toggle({ name })} onChange={(active) => onToggle(banner, active)} />
        <IconButton size="sm" label={m.admin_banner_move_up({ name })} disabled={busy || index === 0} onClick={() => onMove(index, -1)}>
          <ArrowUpIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" label={m.admin_banner_move_down({ name })} disabled={busy || index === total - 1} onClick={() => onMove(index, 1)}>
          <ArrowDownIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" label={m.admin_banner_edit_item({ name })} onClick={() => onEdit(banner)}>
          <PencilIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" danger label={m.admin_banner_delete_item({ name })} onClick={() => onDelete(banner)}>
          <Trash2Icon aria-hidden />
        </IconButton>
      </div>
    </li>
  )
}
