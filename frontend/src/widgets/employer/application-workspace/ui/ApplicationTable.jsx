import { LockOutlined, StopOutlined } from '@ant-design/icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Checkbox, Dropdown, Empty, Skeleton } from 'antd'
import {
  APPLICATION_DECISION_STATUSES,
  APPLICATION_STATUS_TONES,
  applicationKeys,
  decideApplicationStatuses,
  RECRUITER_APPLICATION_STATUS_LABELS,
  TERMINAL_APPLICATION_STATUSES,
} from '@/entities/application/application'
import { FitScoreChip } from '@/entities/application/job-fit'
import { useApplicationDecision } from '@/features/employer/candidate/application-status-decision'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import WorkspaceListFooter from '@/shared/ui/workspace-list/WorkspaceListFooter'
import { formatApplicationDate, initialsOf } from '../model/application-workspace'
import ApplicationRowMenu from './ApplicationRowMenu'
import InterviewBadge from './InterviewBadge'

const nameOf = (application) => application.candidate_name || application.candidate_email || m.employer_workspace_app_candidate_fallback()
const cvTitleOf = (application) => application.submitted_cv_title || application.cv_title || m.employer_workspace_app_cv_fallback()

export function StatusPill({ status }) {
  return (
    <span className={`ws-pill ws-pill--status ws-tone-${APPLICATION_STATUS_TONES[status] || 'slate'}`}>
      {RECRUITER_APPLICATION_STATUS_LABELS[status] || status}
    </span>
  )
}

function SkeletonRows() {
  return [1, 2, 3, 4, 5].map((item) => (
    <div key={item} className="wt-row">
      <Skeleton active avatar title={{ width: '45%' }} paragraph={{ rows: 1, width: '70%' }} className="aw-row-skeleton" />
    </div>
  ))
}

/** Đổi trạng thái nhiều hồ sơ một lần; mỗi hồ sơ chỉ nhận quyết định hợp lệ của nó. */
function BulkStatusButton({ publicIds, onDone }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (status) => decideApplicationStatuses(publicIds, status),
    onSuccess: ({ changed, skipped }) => {
      if (changed) message.success(m.employer_workspace_app_bulk_changed({ count: changed }))
      if (skipped) message.info(m.employer_workspace_app_bulk_skipped({ count: skipped }))
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
      onDone()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_workspace_decision_update_error())),
  })
  return (
    <Dropdown
      trigger={['click']}
      menu={{
        items: APPLICATION_DECISION_STATUSES.map((status) => ({ key: status, label: RECRUITER_APPLICATION_STATUS_LABELS[status] })),
        onClick: ({ key }) => mutation.mutate(key),
      }}
    >
      <Button size="small" loading={mutation.isPending}>{m.employer_workspace_app_move_to()}</Button>
    </Dropdown>
  )
}

function ApplicationRow({ application, rankingEnabled, checked, onCheck, onOpen, onDecide, onSchedule }) {
  const name = nameOf(application)
  const unread = application.status === 'submitted'
  const submission = application.submission_number || 1
  const openJobs = application.candidate_open_jobs || 1
  return (
    <div className={`wt-row aw-row${checked ? ' is-checked' : ''}`} onClick={() => onOpen()}>
      <div className="wt-cell aw-cell--check" onClick={(event) => event.stopPropagation()}>
        <Checkbox
          checked={checked}
          aria-label={m.employer_workspace_app_choose_cv({ cvTitle: cvTitleOf(application), name })}
          onChange={onCheck}
        />
      </div>
      <div className="wt-cell wt-cell--main aw-cell--candidate">
        <span className="aw-avatar" aria-hidden>{initialsOf(name)}</span>
        <div className="min-w-0">
          <div className="aw-name">
            <button
              type="button"
              className={`wt-title aw-name__button${unread ? ' is-unread' : ''}`}
              aria-label={m.employer_workspace_app_view_cv({ cvTitle: cvTitleOf(application), name })}
              onClick={(event) => { event.stopPropagation(); onOpen() }}
            >
              {name}
            </button>
            {application.candidate_account_restricted && <LockOutlined title={m.employer_workspace_app_account_restricted_short()} className="text-amber-500" />}
            {application.candidate_blocked && <StopOutlined title={m.employer_workspace_app_blocked()} aria-label={m.employer_workspace_app_blocked()} className="text-red-500" />}
          </div>
          <div className="wt-meta">
            <span className="truncate">{application.candidate_email}</span>
            {openJobs > 1 && application.candidate_public_id && (
              <button
                type="button"
                className="aw-link"
                onClick={(event) => { event.stopPropagation(); onOpen('candidate') }}
              >
                {m.employer_workspace_app_open_jobs({ count: openJobs })}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="wt-cell">
        <span className="wt-label">{m.employer_workspace_app_job()}</span>
        <span className="aw-cell__strong">{application.job_title}</span>
        <span className="aw-cell__muted">
          {submission > 1
            ? m.employer_workspace_app_resubmitted({ number: submission })
            : application.campaign_channel_label || m.employer_workspace_app_source_applied()}
        </span>
      </div>
      {rankingEnabled && (
        <div className="wt-cell">
          <span className="wt-label">{m.employer_workspace_app_fit()}</span>
          <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />
        </div>
      )}
      <div className="wt-cell wt-cell--status aw-cell--status">
        <StatusPill status={application.status} />
        <InterviewBadge application={application} onOpen={() => onOpen('interviews')} onSchedule={onSchedule} />
      </div>
      <div className="wt-cell">
        <span className="wt-label">{m.employer_workspace_app_applied_date()}</span>
        <span className="aw-cell__strong">{formatApplicationDate(application.applied_at)}</span>
        <span className="aw-cell__muted">
          {new Date(application.applied_at).toLocaleTimeString(getIntlLocale(), { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <div className="wt-cell wt-cell--actions aw-cell--menu">
        <ApplicationRowMenu application={application} candidateName={name} onOpen={onOpen} onDecide={onDecide} onSchedule={onSchedule} />
      </div>
    </div>
  )
}

/** Bảng hồ sơ: chọn nhiều để đổi trạng thái/xóa, mỗi dòng một hồ sơ hiện tại. */
export default function ApplicationTable({ workspace, toolbar }) {
  const { applications, listQuery, checked, setChecked, rankingEnabled } = workspace
  // Một hook cho cả bảng: quyết định áp cho đúng dòng được chọn trong menu; chuyển sang
  // "Phỏng vấn" mở form đặt lịch.
  const { scheduleInterview } = workspace
  const { confirmationModal, decide } = useApplicationDecision(null, '', {
    onInterview: (target, moveOnly) => scheduleInterview(target, { moveOnly }),
  })
  const ids = applications.map((item) => item.public_id)
  const chosen = ids.filter((id) => checked.has(id))
  const chosenClosed = applications
    .filter((item) => checked.has(item.public_id) && TERMINAL_APPLICATION_STATUSES.includes(item.status))
    .map((item) => item.public_id)
  const allChecked = ids.length > 0 && chosen.length === ids.length
  const toggle = (id) => setChecked((current) => {
    const next = new Set(current)
    if (!next.delete(id)) next.add(id)
    return next
  })
  const clear = () => setChecked(new Set())
  const total = workspace.applicationCount
  const first = (workspace.page - 1) * workspace.pageSize + 1

  return (
    <>
      <div className={`wt-table aw-table${rankingEnabled ? ' has-fit' : ''}`} data-testid="application-candidate-list">
        {toolbar}
        {chosen.length > 0 && (
          <div className="aw-bulk" role="region" aria-label={m.employer_workspace_app_bulk_region()}>
            <strong>{m.employer_workspace_app_bulk_chosen({ count: chosen.length })}</strong>
            <button type="button" className="ws-link-button" onClick={clear}>{m.employer_workspace_app_bulk_clear()}</button>
            <span className="aw-bulk__spacer" />
            <BulkStatusButton publicIds={chosen} onDone={clear} />
            <DeleteApplicationsButton
              publicIds={chosenClosed}
              disabled={!chosenClosed.length}
              title={m.employer_workspace_app_delete_title_count({ count: chosenClosed.length })}
              label={m.employer_workspace_app_delete_chosen({ count: chosenClosed.length })}
              onDeleted={clear}
            />
          </div>
        )}
        {/* Ô "Đã kết thúc": xóa một lần mọi hồ sơ đã đóng khớp bộ lọc, không chỉ trang đang xem. */}
        {workspace.filters.status === 'closed' && total > 0 && chosen.length === 0 && (
          <div className="aw-bulk aw-bulk--quiet">
            <DeleteApplicationsButton
              type="link"
              filters={workspace.filterParams}
              title={m.employer_workspace_app_delete_all_title()}
              label={m.employer_workspace_app_delete_all()}
              onDeleted={clear}
            />
          </div>
        )}
        <div className="wt-head">
          <span className="aw-cell--check">
            <Checkbox
              checked={allChecked}
              indeterminate={chosen.length > 0 && !allChecked}
              disabled={!ids.length}
              aria-label={m.employer_workspace_app_choose_page()}
              onChange={() => setChecked(new Set(allChecked ? [] : ids))}
            />
          </span>
          <span>{m.employer_workspace_app_candidate()}</span>
          <span>{m.employer_workspace_app_job()}</span>
          {rankingEnabled && <span>{m.employer_workspace_app_fit()}</span>}
          <span>{m.employer_workspace_app_status_column()}</span>
          <span>{m.employer_workspace_app_applied_date()}</span>
          <span aria-label={m.employer_workspace_app_actions()} />
        </div>
        {listQuery.isError && (
          <div className="p-3">
            <Alert
              showIcon
              type="error"
              title={m.employer_workspace_app_list_load_error()}
              action={<Button size="small" danger onClick={() => listQuery.refetch()}>{m.employer_workspace_retry()}</Button>}
            />
          </div>
        )}
        {listQuery.isLoading && <SkeletonRows />}
        {!listQuery.isLoading && !listQuery.isError && applications.length === 0 && (
          <div className="wt-empty">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={m.employer_workspace_app_list_empty()}>
              {workspace.hasFilters && <Button onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>}
            </Empty>
          </div>
        )}
        {applications.length > 0 && (
          <div aria-busy={listQuery.isFetching} className={`transition-opacity ${listQuery.isPlaceholderData ? 'opacity-60' : ''}`}>
            {applications.map((application) => (
              <ApplicationRow
                key={application.public_id}
                application={application}
                rankingEnabled={rankingEnabled}
                checked={checked.has(application.public_id)}
                onCheck={() => toggle(application.public_id)}
                onOpen={(tab) => (tab === 'candidate'
                  ? workspace.setListFilters({ candidate: application.candidate_public_id, job: '', campaign: '' })
                  : workspace.openApplication(application, tab))}
                onDecide={(status) => decide(status, application)}
                onSchedule={() => scheduleInterview(application)}
              />
            ))}
          </div>
        )}
      </div>
      {total > 0 && (
        <WorkspaceListFooter
          summary={m.employer_workspace_app_range({ first, last: first + applications.length - 1, total: total.toLocaleString(getIntlLocale()) })}
          page={workspace.page}
          pageSize={workspace.pageSize}
          total={total}
          onChange={workspace.changePage}
        />
      )}
      {confirmationModal}
    </>
  )
}
