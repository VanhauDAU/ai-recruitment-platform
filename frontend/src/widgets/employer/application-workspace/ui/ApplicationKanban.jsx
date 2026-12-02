import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Button, Empty, Skeleton } from 'antd'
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
import { formatApplicationDate, initialsOf, KANBAN_COLUMNS } from '../model/application-workspace'
import ApplicationRowMenu from './ApplicationRowMenu'
import InterviewBadge from './InterviewBadge'

const COLUMN_SIZE = 20
const nameOf = (application) => application.candidate_name || application.candidate_email || m.employer_workspace_app_candidate_fallback()

function KanbanCard({ application, overlay = false, onOpen, onDecide, onSchedule }) {
  const name = nameOf(application)
  const submission = application.submission_number || 1
  return (
    <article className={`aw-kcard${overlay ? ' is-overlay' : ''}`}>
      <div className="aw-kcard__head">
        <span className="aw-avatar aw-avatar--sm" aria-hidden>{initialsOf(name)}</span>
        <button type="button" className="aw-kcard__name" onClick={() => onOpen?.()}>{name}</button>
        {application.status === 'submitted' && <span className="aw-new">{m.employer_workspace_app_new_badge()}</span>}
        {!overlay && <ApplicationRowMenu application={application} candidateName={name} onOpen={onOpen} onDecide={onDecide} onSchedule={onSchedule} />}
      </div>
      <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />
      {!overlay && <InterviewBadge application={application} onOpen={() => onOpen?.('interviews')} onSchedule={onSchedule} />}
      <p className="aw-kcard__meta">
        {formatApplicationDate(application.applied_at)}
        {submission > 1 && ` · ${m.employer_workspace_app_resubmitted({ number: submission })}`}
      </p>
    </article>
  )
}

function DraggableCard({ application, onOpen, onDecide, onSchedule }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: application.public_id, data: { application } })
  return (
    <li ref={setNodeRef} {...attributes} {...listeners} className={isDragging ? 'aw-kcard-slot is-dragging' : 'aw-kcard-slot'}>
      <KanbanCard application={application} onOpen={onOpen} onDecide={onDecide} onSchedule={onSchedule} />
    </li>
  )
}

function KanbanColumn({ status, params, dragging, onOpen, onDecide, onSchedule }) {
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
  const state = dragging ? (allowed ? ' is-allowed' : ' is-blocked') : ''

  return (
    <section
      ref={setNodeRef}
      aria-label={RECRUITER_APPLICATION_STATUS_LABELS[status]}
      className={`aw-kcol${state}${isOver && allowed ? ' is-over' : ''}`}
    >
      <header className="aw-kcol__head">
        <span className={`ws-dot ws-tone-${APPLICATION_STATUS_TONES[status]}`} aria-hidden />
        <h3>{RECRUITER_APPLICATION_STATUS_LABELS[status]}</h3>
        <span className="aw-kcol__count">{count}</span>
      </header>
      {query.isLoading && <Skeleton active paragraph={{ rows: 3 }} />}
      {!query.isLoading && rows.length === 0 && (
        <p className="aw-kcol__empty">{allowed ? m.employer_workspace_app_kanban_drop({ status: RECRUITER_APPLICATION_STATUS_LABELS[status] }) : m.employer_workspace_app_kanban_empty()}</p>
      )}
      <ul className="aw-kcol__list">
        {rows.map((application) => (
          <DraggableCard
            key={application.public_id}
            application={application}
            onOpen={(tab) => onOpen(application, tab)}
            onDecide={(next) => onDecide(next, application)}
            onSchedule={() => onSchedule(application)}
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <Button type="text" size="small" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
          {m.employer_workspace_app_kanban_more({ count: count - rows.length })}
        </Button>
      )}
    </section>
  )
}

/**
 * Kanban theo trạng thái cho một tin. Kéo thẻ sang cột khác là ra quyết định (xác nhận +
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
  if (ordering !== 'newest') params.ordering = ordering

  if (!workspace.filters.job) {
    return <div className="wt-empty"><Empty description={m.employer_workspace_app_kanban_pick_job()} /></div>
  }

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
          />
        ))}
      </div>
      <DragOverlay>{dragging && <KanbanCard application={dragging} overlay />}</DragOverlay>
      {confirmationModal}
    </DndContext>
  )
}
