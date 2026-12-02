import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BanIcon, LockIcon } from 'lucide-react'
import {
  APPLICATION_DECISION_STATUSES,
  applicationKeys,
  ApplicationStatusBadge,
  CandidateCell,
  decideApplicationStatuses,
  RECRUITER_APPLICATION_STATUS_LABELS,
  TERMINAL_APPLICATION_STATUSES,
} from '@/entities/application/application'
import { FitScoreChip } from '@/entities/application/job-fit'
import { useApplicationDecision } from '@/features/employer/candidate/application-status-decision'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { message } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, Menu, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { apiOrdering, candidateNameOf, tableOrdering } from '../model/application-workspace'
import ApplicationRowMenu from './ApplicationRowMenu'
import InterviewBadge from './InterviewBadge'

const cvTitleOf = (application) => application.submitted_cv_title || application.cv_title || m.employer_workspace_app_cv_fallback()

/** Đổi trạng thái nhiều hồ sơ một lần; mỗi hồ sơ chỉ nhận quyết định hợp lệ của nó. */
function BulkStatusMenu({ publicIds, onDone }) {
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
    <Menu
      align="start"
      trigger={<Button size="sm" loading={mutation.isPending}>{m.employer_workspace_app_move_to()}</Button>}
      items={APPLICATION_DECISION_STATUSES.map((status) => ({
        key: status,
        label: RECRUITER_APPLICATION_STATUS_LABELS[status],
        onSelect: () => mutation.mutate(status),
      }))}
    />
  )
}

function CandidateName({ application, onOpen }) {
  const name = candidateNameOf(application)
  const openJobs = application.candidate_open_jobs || 1
  return (
    <CandidateCell
      name={name}
      title={(
        <span className="inline-flex max-w-full items-center gap-1.5">
          <button
            type="button"
            className={`truncate text-left hover:text-brand-strong ${application.status === 'submitted' ? 'font-bold' : 'font-semibold'}`}
            aria-label={m.employer_workspace_app_view_cv({ cvTitle: cvTitleOf(application), name })}
            onClick={() => onOpen()}
          >
            {name}
          </button>
          {application.candidate_account_restricted && (
            <LockIcon className="size-3.5 shrink-0 text-warning" aria-label={m.employer_workspace_app_account_restricted_short()} />
          )}
          {application.candidate_blocked && (
            <BanIcon className="size-3.5 shrink-0 text-danger" aria-label={m.employer_workspace_app_blocked()} />
          )}
        </span>
      )}
      meta={(
        <>
          {application.candidate_email}
          {openJobs > 1 && application.candidate_public_id && (
            <>
              {' · '}
              <button type="button" className="font-semibold text-brand-strong hover:underline" onClick={() => onOpen('candidate')}>
                {m.employer_workspace_app_open_jobs({ count: openJobs })}
              </button>
            </>
          )}
        </>
      )}
    />
  )
}

/** Bảng hồ sơ: sắp xếp ở tiêu đề cột, chọn nhiều để đổi trạng thái/xóa, bấm dòng mở chi tiết. */
export default function ApplicationTable({ workspace }) {
  const { applications, listQuery, rankingEnabled, scheduleInterview } = workspace
  // Một hook cho cả bảng: quyết định áp cho đúng dòng được chọn trong menu; chuyển sang
  // "Phỏng vấn" mở form đặt lịch.
  const { confirmationModal, decide } = useApplicationDecision(null, '', {
    onInterview: (target, moveOnly) => scheduleInterview(target, { moveOnly }),
  })
  const chosen = workspace.selectedKeys
  const chosenClosed = applications
    .filter((item) => chosen.includes(item.public_id) && TERMINAL_APPLICATION_STATUSES.includes(item.status))
    .map((item) => item.public_id)
  const clear = () => workspace.setSelectedKeys([])
  const open = (application, tab) => (tab === 'candidate'
    ? workspace.setListFilters({ candidate: application.candidate_public_id, job: '', campaign: '' })
    : workspace.openApplication(application, tab))
  const sort = tableOrdering(workspace.ordering)

  const columns = [
    {
      key: 'candidate',
      title: m.employer_workspace_app_candidate(),
      sortField: 'candidate',
      card: 'title',
      minWidth: 240,
      render: (application) => <CandidateName application={application} onOpen={(tab) => open(application, tab)} />,
    },
    {
      key: 'job',
      title: m.employer_workspace_app_job(),
      minWidth: 200,
      render: (application) => {
        const submission = application.submission_number || 1
        return (
          <div className="min-w-0">
            <p className="m-0 truncate font-medium">{application.job_title}</p>
            <p className="m-0 truncate text-[12.5px] text-fg-subtle">
              {submission > 1
                ? m.employer_workspace_app_resubmitted({ number: submission })
                : application.campaign_channel_label || m.employer_workspace_app_source_applied()}
            </p>
          </div>
        )
      },
    },
    rankingEnabled && {
      key: 'fit',
      // Điểm AI chỉ là tham khảo: nhãn ngay ở tiêu đề để NTD không coi đó là kết luận.
      title: (
        <span className="inline-flex items-center gap-1.5" title={m.employer_workspace_app_fit_reference_hint()}>
          {m.employer_workspace_app_fit()}
          <Badge>{m.employer_workspace_app_fit_reference()}</Badge>
        </span>
      ),
      label: `${m.employer_workspace_app_fit()} (${m.employer_workspace_app_fit_reference()})`,
      sortField: 'ai_match',
      // Bấm chip mở drawer thẳng tab Đánh giá AI (tab chỉ có khi hồ sơ có trạng thái đối sánh).
      render: (application) => application.ai_match_status && (
        <button type="button" className="fit-chip-button" aria-label={m.employer_workspace_match_open_aria()} onClick={() => open(application, 'ai')}>
          <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />
        </button>
      ),
    },
    {
      key: 'status',
      title: m.employer_workspace_app_status_column(),
      render: (application) => (
        <div className="flex flex-col items-start gap-1">
          <ApplicationStatusBadge status={application.status} variant="dot" />
          <InterviewBadge application={application} onOpen={() => open(application, 'interviews')} onSchedule={() => scheduleInterview(application)} />
        </div>
      ),
    },
    {
      key: 'applied_at',
      title: m.employer_workspace_app_applied_date(),
      sortField: 'applied_at',
      render: (application) => (
        <div>
          <p className="m-0">{formatDate(application.applied_at)}</p>
          <p className="m-0 text-[12.5px] text-fg-subtle">{formatClockTime(application.applied_at)}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      title: <span className="sr-only">{m.employer_workspace_app_actions()}</span>,
      align: 'right',
      card: 'plain',
      render: (application) => (
        <ApplicationRowMenu
          application={application}
          onOpen={(tab) => open(application, tab)}
          onDecide={(status) => decide(status, application)}
          onSchedule={() => scheduleInterview(application)}
        />
      ),
    },
  ].filter(Boolean)

  return (
    <div className="[&>.ds-alert]:m-3">
      <QueryState
        query={listQuery}
        errorTitle={m.employer_workspace_app_list_load_error()}
        skeleton={<DataTable columns={columns} rows={[]} loading rowKey="public_id" />}
        empty={(
          <EmptyState
            title={m.employer_workspace_app_list_empty()}
            action={workspace.hasFilters && <Button onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>}
          />
        )}
      >
        <DataTable
          columns={columns}
          rows={applications}
          caption={m.employer_workspace_title_applications()}
          ordering={sort}
          onOrderingChange={(next) => workspace.setOrdering(apiOrdering(next, sort))}
          selectedKeys={chosen}
          onSelectionChange={workspace.setSelectedKeys}
          bulkActions={(
            <>
              <BulkStatusMenu publicIds={chosen} onDone={clear} />
              <DeleteApplicationsButton
                publicIds={chosenClosed}
                disabled={!chosenClosed.length}
                title={m.employer_workspace_app_delete_title_count({ count: chosenClosed.length })}
                label={m.employer_workspace_app_delete_chosen({ count: chosenClosed.length })}
                onDeleted={clear}
              />
            </>
          )}
          onRowClick={(application) => open(application)}
          activeKey={workspace.selectedPublicId}
          className={listQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}
        />
      </QueryState>
      <div className="border-t border-line px-4 py-3 empty:hidden">
        <Pagination page={workspace.page} pageSize={workspace.pageSize} total={workspace.applicationCount} onChange={workspace.changePage} />
      </div>
      {confirmationModal}
    </div>
  )
}
