import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { CheckIcon, EllipsisIcon, GripVerticalIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { documentStatusMeta } from '@/entities/company/admin-employer-verification'
import { cx } from '@/shared/lib/cx'
import { formatDateTime } from '@/shared/lib/date-time'
import { Button, EmptyState, IconButton, Menu, StatusDot } from '@/shared/ui/core'
import { statusTone } from '../model/status-tone'

const COLUMNS = [
  { status: 'pending', label: 'Chờ duyệt', acceptsDrop: false },
  { status: 'changes_requested', label: 'Cần bổ sung', acceptsDrop: true },
  { status: 'approved', label: 'Đã duyệt', acceptsDrop: true },
  { status: 'rejected', label: 'Từ chối', acceptsDrop: true },
]

const REVIEW_DECISIONS = COLUMNS.filter((column) => column.acceptsDrop)

function DocumentCard({ document, selected, canReview, saving, onSelect, onDecision }) {
  const draggable = useDraggable({ id: document.public_id, data: { document }, disabled: !canReview })
  const decisions = REVIEW_DECISIONS.filter((column) => column.status !== document.status)

  return (
    <article
      ref={draggable.setNodeRef}
      style={{ transform: CSS.Translate.toString(draggable.transform), opacity: draggable.isDragging ? 0.35 : 1 }}
      className={cx(
        'grid gap-2 rounded-lg border bg-surface p-2',
        selected ? 'border-brand ring-2 ring-brand-soft' : 'border-line',
      )}
      aria-label={`${document.doc_type_label}, ${documentStatusMeta(document.status).label}`}
    >
      <div className="flex items-start gap-1">
        {canReview && (
          <button
            type="button"
            className="mt-0.5 cursor-grab rounded p-0.5 text-fg-faint hover:text-fg-muted"
            aria-label={`Kéo ${document.doc_type_label} sang trạng thái khác`}
            title="Kéo sang cột trạng thái khác"
            {...draggable.attributes}
            {...draggable.listeners}
          >
            <GripVerticalIcon aria-hidden className="size-4" />
          </button>
        )}
        <button
          type="button"
          className="grid min-w-0 flex-1 gap-0.5 rounded text-left"
          aria-label={`Xem ${document.doc_type_label}`}
          onClick={() => onSelect(document.public_id)}
        >
          <strong className="text-[13px] text-fg">{document.doc_type_label}</strong>
          <span className="truncate text-xs text-fg-muted">{document.file_name}</span>
          <span className="text-xs text-fg-subtle">
            {`Phiên ${document.version} · ${formatDateTime(document.created_at, { fallback: 'Chưa có ngày nộp' })}`}
          </span>
          {document.duplicate_company_count > 0 && (
            <span className="flex items-center gap-1 text-xs font-medium text-warning">
              <TriangleAlertIcon aria-hidden className="size-3.5" /> Trùng tệp với công ty khác
            </span>
          )}
        </button>
        {canReview && decisions.length > 0 && (
          <Menu
            trigger={(
              <IconButton size="sm" label={`Đổi trạng thái ${document.doc_type_label}`}>
                <EllipsisIcon aria-hidden />
              </IconButton>
            )}
            items={decisions.map((column) => ({
              key: column.status,
              label: column.label,
              onSelect: () => onDecision(document, column.status),
            }))}
          />
        )}
      </div>
      {canReview && document.status === 'pending' && (
        <Button
          block
          size="sm"
          variant="primary"
          icon={<CheckIcon aria-hidden />}
          loading={saving}
          aria-label={`Duyệt ${document.doc_type_label}`}
          onClick={() => onDecision(document, 'approved')}
        >
          {saving ? 'Đang lưu…' : 'Duyệt'}
        </Button>
      )}
    </article>
  )
}

function DocumentColumn({ column, documents, canReview, selectedDocumentId, savingDocumentId, onSelect, onDecision }) {
  const droppable = useDroppable({
    id: `document-status:${column.status}`,
    data: { status: column.status },
    disabled: !canReview || !column.acceptsDrop,
  })
  return (
    <section
      ref={droppable.setNodeRef}
      className={cx(
        'grid content-start gap-2 rounded-lg border border-dashed p-2',
        droppable.isOver ? 'border-brand bg-brand-soft' : 'border-transparent bg-subtle',
      )}
      aria-label={`${column.label}, ${documents.length} giấy tờ`}
    >
      <header className="flex items-center justify-between gap-2 px-1">
        <StatusDot tone={statusTone(column.status)}>{column.label}</StatusDot>
        <span className="text-xs font-semibold text-fg-muted tabular-nums">{documents.length}</span>
      </header>
      {documents.map((document) => (
        <DocumentCard
          key={document.public_id}
          document={document}
          canReview={canReview}
          selected={selectedDocumentId === document.public_id}
          saving={savingDocumentId === document.public_id}
          onSelect={onSelect}
          onDecision={onDecision}
        />
      ))}
      {documents.length === 0 && (
        <p className="m-0 px-1 text-xs text-fg-faint">
          {column.acceptsDrop && canReview ? 'Thả giấy tờ vào đây' : 'Không có giấy tờ'}
        </p>
      )}
    </section>
  )
}

/**
 * Bảng trạng thái giấy tờ hiện hành: chọn để xem, duyệt một chạm, kéo thả hoặc menu "…" để
 * đổi trạng thái (yêu cầu bổ sung/từ chối do nơi gọi hỏi lý do).
 */
export default function VerificationDocumentBoard({
  documents,
  selectedDocumentId,
  canReview,
  savingDocumentId,
  onSelect,
  onDecision,
}) {
  const [activeDocument, setActiveDocument] = useState(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )

  if (!documents.length) return <EmptyState compact title="Chưa có giấy tờ hiện hành" />

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={({ active }) => setActiveDocument(active.data.current?.document || null)}
      onDragCancel={() => setActiveDocument(null)}
      onDragEnd={({ active, over }) => {
        const document = active.data.current?.document
        const targetStatus = over?.data.current?.status
        setActiveDocument(null)
        if (document && targetStatus && targetStatus !== 'pending' && targetStatus !== document.status) {
          onDecision(document, targetStatus)
        }
      }}
    >
      <div className="@container" role="region" aria-label="Bảng trạng thái giấy tờ">
        <div className="grid gap-2 @lg:grid-cols-2 @4xl:grid-cols-4">
          {COLUMNS.map((column) => (
            <DocumentColumn
              key={column.status}
              column={column}
              documents={documents.filter((document) => document.status === column.status)}
              canReview={canReview}
              selectedDocumentId={selectedDocumentId}
              savingDocumentId={savingDocumentId}
              onSelect={onSelect}
              onDecision={onDecision}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {activeDocument && (
          <div className="grid gap-0.5 rounded-lg border border-brand bg-surface p-2 shadow-overlay">
            <strong className="text-[13px] text-fg">{activeDocument.doc_type_label}</strong>
            <span className="truncate text-xs text-fg-muted">{activeDocument.file_name}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
