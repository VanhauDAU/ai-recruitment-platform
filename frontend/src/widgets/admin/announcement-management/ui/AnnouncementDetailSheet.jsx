import {
  ArchiveIcon,
  BellRingIcon,
  CopyIcon,
  EllipsisIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  RocketIcon,
} from 'lucide-react'
import { useState } from 'react'
import {
  ANNOUNCEMENT_LIFECYCLE_STATES,
  latestAnnouncementRevision,
} from '@/entities/content/announcement'
import { m } from '@/shared/config/i18n'
import { formatDateTime, VN_TIME_ZONE } from '@/shared/lib/date-time'
import { Alert, Badge, Button, DescriptionList, IconButton, Menu, QueryState, Sheet, Tabs } from '@/shared/ui/core'
import {
  KIND_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  SURFACE_LABELS,
} from '../model/announcement-options'
import { AuditHistory, RevisionHistory } from './AnnouncementHistory'
import AnnouncementMetrics from './AnnouncementMetrics'
import AnnouncementPreview from './AnnouncementPreview'

const formatDate = (value) =>
  formatDateTime(value, { dateStyle: 'medium', timeZone: VN_TIME_ZONE, fallback: 'Không giới hạn' })

function DetailOverview({ detail }) {
  const revision = latestAnnouncementRevision(detail)
  return (
    <div className="grid gap-5">
      <DescriptionList
        columns={2}
        items={[
          {
            key: 'status',
            label: 'Trạng thái',
            value: (
              <Badge tone={STATUS_TONES[detail.presentation_status]}>
                {STATUS_LABELS[detail.presentation_status] || detail.presentation_status}
              </Badge>
            ),
          },
          { key: 'token', label: 'Revision token', value: detail.revision_token },
          // Người đã đóng thông báo chỉ thấy lại khi số này tăng.
          { key: 'dismissal', label: 'Phiên bản hiển thị lại', value: detail.dismissal_version },
          { key: 'kind', label: 'Loại', value: KIND_LABELS[revision.kind] || revision.kind },
          { key: 'priority', label: 'Priority', value: revision.priority },
          { key: 'starts', label: 'Bắt đầu', value: formatDate(revision.starts_at) },
          { key: 'ends', label: 'Kết thúc', value: formatDate(revision.ends_at) },
          {
            key: 'surfaces',
            label: 'Surface',
            value: (
              <span className="flex flex-wrap gap-1">
                {revision.surfaces.map((surface) => <Badge key={surface}>{SURFACE_LABELS[surface] || surface}</Badge>)}
              </span>
            ),
          },
          { key: 'include', label: 'Route include', value: revision.include_path_prefixes.join(', ') || 'Tất cả route', full: true },
          { key: 'exclude', label: 'Route exclude', value: revision.exclude_path_prefixes.join(', ') || 'Không có', full: true },
        ]}
      />
      <AnnouncementPreview values={revision} />
    </div>
  )
}

function LifecycleActions({ detail, pendingType, onAction, onDuplicate, onEdit, onRename }) {
  const state = detail.lifecycle_state
  const isArchived = state === ANNOUNCEMENT_LIFECYCLE_STATES.ARCHIVED
  const isPublished = state === ANNOUNCEMENT_LIFECYCLE_STATES.PUBLISHED
  const isPaused = state === ANNOUNCEMENT_LIFECYCLE_STATES.PAUSED
  const publishRevision = detail.draft_revision_number || latestAnnouncementRevision(detail)?.number
  const canPublish = !isArchived && publishRevision && (state === ANNOUNCEMENT_LIFECYCLE_STATES.DRAFT || detail.draft_revision_number)
  const action = (type, label, icon) => (
    <Button size="sm" icon={icon} loading={pendingType === type} onClick={() => onAction(type)}>{label}</Button>
  )

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canPublish && (
        <Button
          size="sm"
          variant="primary"
          icon={<RocketIcon aria-hidden />}
          loading={pendingType === 'publish'}
          onClick={() => onAction('publish', { revision: publishRevision })}
        >
          {detail.draft_revision_number ? 'Phát hành revision mới' : 'Phát hành'}
        </Button>
      )}
      {!isArchived && <Button size="sm" icon={<PencilIcon aria-hidden />} onClick={onEdit}>Tạo revision</Button>}
      {isPublished && action('pause', 'Tạm dừng', <PauseIcon aria-hidden />)}
      {isPaused && action('resume', 'Tiếp tục', <PlayIcon aria-hidden />)}
      {isPublished && action('reset-dismissals', 'Hiện lại cho người đã đóng', <BellRingIcon aria-hidden />)}
      <Menu
        trigger={<IconButton label={m.ui_more_actions()} size="sm"><EllipsisIcon aria-hidden /></IconButton>}
        items={[
          !isArchived && { key: 'rename', label: 'Đổi tên', icon: <PencilIcon aria-hidden />, onSelect: onRename },
          { key: 'duplicate', label: 'Nhân bản', icon: <CopyIcon aria-hidden />, onSelect: onDuplicate },
          !isArchived && { key: 'archive', label: 'Lưu trữ', icon: <ArchiveIcon aria-hidden />, danger: true, onSelect: () => onAction('archive') },
        ]}
      />
    </div>
  )
}

/** Chi tiết một thông báo: thao tác vòng đời, tổng quan + xem trước, hiệu quả, revision, audit. */
export default function AnnouncementDetailSheet({ conflict, query, onAction, onClose, onReload, open, pendingType, ...handlers }) {
  // Tab giữ nguyên khi chi tiết tải lại (sau thao tác/refetch); chỉ về tab đầu khi mở thông báo khác.
  const [tabState, setTabState] = useState({ id: null, key: 'overview' })
  const detail = query.data
  const activeTab = tabState.id === detail?.public_id ? tabState.key : 'overview'

  return (
    <Sheet open={open} onClose={onClose} size="lg" title={detail?.internal_name || 'Chi tiết thông báo'}>
      <div className="grid gap-4">
        {conflict && (
          <Alert
            tone="warning"
            title="Dữ liệu đã thay đổi ở phiên khác"
            description={conflict.detail}
            action={<Button size="sm" onClick={onReload}>Tải bản mới nhất</Button>}
          />
        )}
        <QueryState query={query} errorTitle="Không thể tải chi tiết thông báo">
          {(data) => (
            <>
              <LifecycleActions detail={data} pendingType={pendingType} onAction={onAction} {...handlers} />
              <Tabs
                value={activeTab}
                onChange={(key) => setTabState({ id: data.public_id, key })}
                items={[
                  { value: 'overview', label: 'Tổng quan & preview', content: <DetailOverview detail={data} /> },
                  { value: 'metrics', label: 'Hiệu quả', content: <AnnouncementMetrics publicId={data.public_id} /> },
                  { value: 'revisions', label: `Revision (${data.revisions.length})`, content: <RevisionHistory revisions={data.revisions} /> },
                  { value: 'audit', label: `Audit (${data.audit_events.length})`, content: <AuditHistory events={data.audit_events} /> },
                ]}
              />
            </>
          )}
        </QueryState>
      </div>
    </Sheet>
  )
}
