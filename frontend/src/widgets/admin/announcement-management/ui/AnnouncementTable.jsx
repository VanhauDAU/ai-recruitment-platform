import { ChevronRightIcon, ClockIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDateTime, VN_TIME_ZONE } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Button } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { KIND_LABELS, STATUS_LABELS, STATUS_TONES, SURFACE_LABELS } from '../model/announcement-options'

const formatDate = (value, fallback = 'Không giới hạn') =>
  formatDateTime(value, { timeZone: VN_TIME_ZONE, fallback })

function Identity({ item }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <strong className="max-w-full truncate font-semibold text-fg">{item.internal_name}</strong>
      <span className="text-xs text-fg-muted">{item.public_id}</span>
      <div className="flex flex-wrap gap-1">
        {item.surfaces.map((surface) => <Badge key={surface}>{SURFACE_LABELS[surface] || surface}</Badge>)}
      </div>
    </div>
  )
}

function RevisionStatus({ item }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone={STATUS_TONES[item.presentation_status]}>
        {STATUS_LABELS[item.presentation_status] || item.presentation_status}
      </Badge>
      <span className="text-xs text-fg-muted">
        {item.active_revision_number ? `Đang phát hành r${item.active_revision_number}` : 'Chưa phát hành'}
      </span>
      {item.draft_revision_number && <Badge tone="progress">Có draft r{item.draft_revision_number}</Badge>}
    </div>
  )
}

const number = (key) => (item) => formatNumber(item[key], { fallback: '0' })

/** Bảng thông báo: mọi cột dữ liệu sắp xếp phía server; bấm dòng để mở chi tiết. */
export default function AnnouncementTable({ rows, loading, ordering, onOrderingChange, onOpen }) {
  const columns = [
    { key: 'internal_name', title: 'Thông báo & surface', sortField: 'internal_name', card: 'title', minWidth: 240, render: (item) => <Identity item={item} /> },
    { key: 'lifecycle_state', title: 'Trạng thái', sortField: 'lifecycle_state', minWidth: 160, render: (item) => <RevisionStatus item={item} /> },
    {
      key: 'kind',
      title: 'Loại',
      sortField: 'kind',
      render: (item) => (item.kind
        ? <Badge tone="info">{KIND_LABELS[item.kind] || item.kind}</Badge>
        : <span className="text-fg-subtle">Chưa phát hành</span>),
    },
    {
      key: 'starts_at',
      title: 'Lịch hiển thị',
      sortField: 'starts_at',
      minWidth: 170,
      render: (item) => (
        <div className="flex flex-col gap-0.5 text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1"><ClockIcon aria-hidden className="size-3" />{formatDate(item.starts_at, 'Hiệu lực ngay')}</span>
          <span>→ {formatDate(item.ends_at)}</span>
        </div>
      ),
    },
    { key: 'priority', title: 'Ưu tiên', sortField: 'priority', align: 'center', render: (item) => item.priority ?? '—' },
    { key: 'impressions', title: 'Hiển thị', sortField: 'impressions', align: 'right', render: number('impressions') },
    { key: 'clicks', title: 'Click', sortField: 'clicks', align: 'right', render: number('clicks') },
    { key: 'ctr', title: 'CTR', sortField: 'ctr', align: 'right', render: (item) => `${formatNumber(item.ctr, { fallback: '0' })}%` },
    { key: 'dismisses', title: 'Dismiss', sortField: 'dismisses', align: 'right', render: number('dismisses') },
    {
      key: 'updated_at',
      title: 'Cập nhật',
      sortField: 'updated_at',
      render: (item) => <span title={`Tạo lúc ${formatDate(item.created_at)}`}>{formatDate(item.updated_at, 'Chưa cập nhật')}</span>,
    },
    {
      key: 'actions',
      title: 'Thao tác',
      align: 'right',
      card: 'plain',
      render: (item) => (
        <Button size="sm" variant="ghost" iconRight={<ChevronRightIcon aria-hidden />} onClick={() => onOpen(item.public_id)}>
          Chi tiết
        </Button>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      rows={rows}
      loading={loading}
      ordering={ordering}
      onOrderingChange={onOrderingChange}
      onRowClick={(item) => onOpen(item.public_id)}
      caption={m.admin_nav_announcements()}
    />
  )
}
