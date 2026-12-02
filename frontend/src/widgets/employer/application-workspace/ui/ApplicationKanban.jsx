import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  APPLICATION_STATUS_TONES,
  applicationKeys,
  getRecruiterApplicationPage,
  RECRUITER_APPLICATION_STATUS_LABELS,
} from '@/entities/application/application'
import { FitScoreChip } from '@/entities/application/job-fit'
import { useApplicationDecision } from '@/features/employer/candidate/application-status-decision'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { Avatar, Badge, Button, CountBadge, SkeletonText, StatusDot } from '@/shared/ui/core'
import { candidateNameOf, KANBAN_COLUMNS } from '../model/application-workspace'
import ApplicationRowMenu from './ApplicationRowMenu'
import InterviewBadge from './InterviewBadge'
import './application-workspace.css'

const COLUMN_SIZE = 20

function KanbanCard({ application, overlay = false, onOpen, onDecide, onSchedule, onFilterJob }) {
  const name = candidateNameOf(application)
  const submission = application.submission_number || 1
  return (
    <article className="aw-kcard" data-overlay={overlay || undefined}>
      <div className="flex min-w-0 items-center gap-2">
        <Avatar name={name} size="xs" />
        <button type="button" className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold hover:text-brand-strong" onClick={() => onOpen?.()}>
          {name}
        </button>
        {application.status === 'submitted' && <Badge tone="brand">{m.employer_workspace_app_new_badge()}</Badge>}
        {!overlay && <ApplicationRowMenu application={application} onOpen={onOpen} onDecide={onDecide} onSchedule={onSchedule} />}
      </div>
      {/* Bảng gồm nhiều tin: thẻ ghi tin ứng tuyển, bấm để chỉ xem tin đó. */}
      {onFilterJob && application.job_title && (
        <button
          type="button"
          className="truncate text-left text-xs text-fg-subtle hover:text-brand-strong"
          title={m.employer_workspace_app_kanban_only_job({ job: application.job_title })}
          onClick={onFilterJob}
        >
          {application.job_title}
        </button>
      )}
      <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />
      {!overlay && <InterviewBadge application={application} onOpen={() => onOpen?.('interviews')} onSchedule={onSchedule} />}
      <p className="m-0 text-xs text-fg-faint">
        {formatDate(application.applied_at)}
        {submission > 1 && ` · ${m.employer_workspace_app_resubmitted({ number: submission })}`}
      </p>
    </article>
  )
}

function DraggableCard({ application, ...handlers }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: application.public_id, data: { application } })
  return (
    <li ref={setNodeRef} {...attributes} {...listeners} className="aw-kcard-slot" data-dragging={isDragging || undefined}>
      <KanbanCard application={application} {...handlers} />
    </li>
  )
}

function KanbanColumn({ status, params, dragging, onOpen, onDecide, onSchedule, onFilterJob }) {
  const columnParams = { ...params, status, page_size: COLUMN_SIZE }
  const query = useInfiniteQuery({
    queryKey: applicationKeys.recruiterKanban(columnParams),
    queryFn: ({ pageParam }) => getRecruiterApplicationPage({ ...columnParams, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  })
  // Thả được khi trạng thái của cột là một quyết định hợp lệ cho thẻ đang kéo.
  const allowed = Boolean(dragging?.available_decisions?.includes(status))
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !allowed })
  const rows = query.data?.pages.flatMap((page) => page.results || []) || []
  const count = query.data?.pages[0]?.count ?? 0
  const label = RECRUITER_APPLICATION_STATUS_LABELS[status]

  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className="aw-kcol"
      data-drop={dragging ? (allowed ? 'allowed' : 'blocked') : undefined}
      data-over={(isOver && allowed) || undefined}
    >
      <header className="flex items-center gap-2 px-1.5 py-1">
        <h3 className="m-0 flex-1 text-[13px] font-semibold">
          <StatusDot tone={APPLICATION_STATUS_TONES[status]}>{label}</StatusDot>
        </h3>
        <CountBadge count={count} muted />
      </header>
      {query.isLoading && <SkeletonText lines={3} />}
      {!query.isLoading && rows.length === 0 && (
        <p className="m-0 rounded-lg border border-dashed border-line-strong px-2 py-4 text-center text-xs text-fg-faint">
          {allowed ? m.employer_workspace_app_kanban_drop({ status: label }) : m.employer_workspace_app_kanban_empty()}
        </p>
      )}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((application) => (
          <DraggableCard
            key={application.public_id}
            application={application}
            onOpen={(tab) => onOpen(application, tab)}
            onDecide={(next) => onDecide(next, application)}
            onSchedule={() => onSchedule(application)}
            onFilterJob={onFilterJob && (() => onFilterJob(application.job))}
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <Button variant="ghost" size="sm" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
          {m.employer_workspace_app_kanban_more({ count: count - rows.length })}
        </Button>
      )}
    </section>
  )
}

/**
 * Kanban theo trạng thái cho phạm vi đang lọc (mọi tin, một chiến dịch hay một tin). Kéo thẻ sang cột khác là ra quyết định (xác nhận +
 * hoàn tác như nút); chỉ cột hợp lệ nhận thả. Menu ⋯ trên thẻ thay kéo thả cho bàn phím.
 */
export default function ApplicationKanban({ workspace }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  // Thả vào cột "Phỏng vấn" mở form đặt lịch (có nút chỉ chuyển trạng thái).
  const { confirmationModal, decide } = useApplicationDecision(null, '', {
    onInterview: (target, moveOnly) => workspace.scheduleInterview(target, { moveOnly }),
  })
  const [dragging, setDragging] = useState(null)
  const { ordering, filterParams } = workspace
  const { status: _status, scope: _scope, ...params } = filterParams
  if (ordering) params.ordering = ordering
  const filterJob = params.job ? undefined : (job) => workspace.setListFilters({ job })

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => setDragging(active.data.current.application)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null)
        if (over) decide(over.id, active.data.current.application)
      }}
    >
      <div className="aw-kanban" data-testid="application-kanban">
        {KANBAN_COLUMNS.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            params={params}
            dragging={dragging}
            onOpen={workspace.openApplication}
            onDecide={decide}
            onSchedule={workspace.scheduleInterview}
            onFilterJob={filterJob}
          />
        ))}
      </div>
      <DragOverlay>{dragging && <KanbanCard application={dragging} overlay />}</DragOverlay>
      {confirmationModal}
    </DndContext>
  )
}
