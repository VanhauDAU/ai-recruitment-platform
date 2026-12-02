import { useQuery } from '@tanstack/react-query'
import { CheckIcon } from 'lucide-react'
import {
  applicationKeys,
  getRecruiterApplicationSubmissions,
  RECRUITER_APPLICATION_STATUS_LABELS,
  TERMINAL_APPLICATION_STATUSES,
} from '@/entities/application/application'
import { ApplicationDecisionBar } from '@/features/employer/candidate/application-status-decision'
import { BlockCandidateButton } from '@/features/employer/candidate/block-candidate'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'
import { SaveToTalentPoolButton } from '@/features/employer/candidate/save-to-talent-pool'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Alert, Button, DescriptionList, LinkButton, Select, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { pendingNoticeOf, statusSteps } from '../model/application-workspace'
import ApplicationCvPreview from './ApplicationCvPreview'
import ApplicationHistoryTimeline from './ApplicationHistoryTimeline'
import MessageCandidateButton from './MessageCandidateButton'

const SOURCE_LABELS = {
  applied: m.employer_workspace_app_source_applied(),
  recommended: m.employer_workspace_app_source_recommended(),
  invited: m.employer_workspace_app_source_invited(),
}
const EYEBROW = 'm-0 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle'

/** "Lần 3 · mới nhất ▾": xem lại CV và kết quả của các lần nộp trước vào cùng tin. */
function SubmissionSwitcher({ application, value, onChange }) {
  const number = application.submission_number || 1
  const query = useQuery({
    queryKey: applicationKeys.submissions(application.public_id),
    queryFn: () => getRecruiterApplicationSubmissions(application.public_id),
    enabled: number > 1,
  })
  if (number < 2) return null
  const previous = Array.isArray(query.data) ? query.data : []
  return (
    <div className="w-56 max-w-full">
      <Select
        size="sm"
        aria-label={m.employer_workspace_app_previous_submissions()}
        value={value}
        options={[
          { value: '', label: m.employer_workspace_app_submission_latest({ number }) },
          ...previous.map((item, index) => ({
            value: item.public_id,
            label: `${m.employer_workspace_app_submission({ number: number - index - 1 })} · ${formatDate(item.applied_at)}`,
          })),
        ]}
        onChange={(next) => onChange(next ? previous.find((item) => item.public_id === next) : null)}
      />
    </div>
  )
}

/**
 * Ứng viên bị hạn chế, đang bị chặn, hoặc có dấu hiệu ứng tuyển hàng loạt: gộp vào một Alert,
 * điều nghiêm trọng nhất làm tiêu đề.
 */
function TrustAlert({ application }) {
  const notices = [
    application.candidate_blocked && {
      tone: 'danger',
      title: m.employer_workspace_app_blocked_title(),
      action: <LinkButton to={employerAppPath('/ung-vien-bi-chan')} size="sm" variant="ghost">{m.employer_workspace_app_manage()}</LinkButton>,
    },
    application.candidate_account_restricted && {
      tone: 'warning',
      title: m.employer_workspace_app_account_restricted_title(),
      detail: m.employer_workspace_app_account_restricted_description(),
    },
    application.mass_apply_signal && {
      tone: 'warning',
      title: m.employer_workspace_app_mass_apply_title(),
      detail: m.employer_workspace_app_mass_apply_description({
        jobs: application.mass_apply_signal.jobs,
        days: application.mass_apply_signal.window_days,
      }),
    },
  ].filter(Boolean)
  if (!notices.length) return null
  const [first, ...rest] = notices
  return (
    <Alert tone={first.tone} title={first.title} action={first.action}>
      {(first.detail || rest.length > 0) && (
        <>
          {first.detail && <p className="m-0">{first.detail}</p>}
          {rest.map((notice) => <p key={notice.title} className="m-0">{notice.title}{notice.detail ? `: ${notice.detail}` : ''}</p>)}
        </>
      )}
    </Alert>
  )
}

/** Các bước hồ sơ đã qua, bước hiện tại và bước còn lại. */
function StatusStepper({ application }) {
  const steps = statusSteps(application)
  const ended = ['rejected', 'withdrawn'].includes(application.status)
  return (
    <>
      <ol className="m-0 grid list-none auto-cols-fr grid-flow-col p-0" aria-label={m.employer_workspace_app_status_steps()}>
        {steps.map(({ step, at, state }, index) => (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`relative flex flex-col items-center gap-1 text-center ${index > 0 ? `before:absolute before:top-[13px] before:right-[calc(50%+16px)] before:left-[calc(-50%+16px)] before:h-0.5 ${state === 'todo' ? 'before:bg-line' : 'before:bg-brand'}` : ''}`}
          >
            <span
              aria-hidden
              className={`flex size-7 items-center justify-center rounded-full text-[13px] font-bold ${
                state === 'done' ? 'bg-brand text-white' : state === 'current' ? 'border-2 border-brand bg-surface text-brand-strong' : 'border border-line-strong bg-surface text-fg-faint'
              }`}
            >
              {state === 'done' ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            <span className={`text-[11px] sm:text-xs ${state === 'todo' ? 'text-fg-faint' : state === 'current' ? 'font-semibold' : 'font-medium'}`}>
              {RECRUITER_APPLICATION_STATUS_LABELS[step]}
            </span>
            <span className="min-h-4 text-[11px] text-fg-faint">{at ? formatDate(at) : ''}</span>
          </li>
        ))}
      </ol>
      {ended && (
        <p className="m-0 rounded-lg bg-subtle px-3 py-2 text-[13px] text-fg-muted">
          {m.employer_workspace_app_ended_as({ status: RECRUITER_APPLICATION_STATUS_LABELS[application.status] })}
        </p>
      )}
    </>
  )
}

function TextBlock({ children }) {
  return <p className="m-0 whitespace-pre-wrap rounded-lg bg-subtle px-3 py-2 text-[13.5px] text-fg-muted">{children}</p>
}

/**
 * Tab "Thông tin ứng tuyển": trái là trạng thái, quyết định, chi tiết ứng tuyển và lịch sử xử
 * lý; phải là CV đã nộp. `submission` là một lần nộp cũ, chỉ để xem.
 * `onInterview(application, moveOnly)`: chuyển sang "Phỏng vấn" mở form đặt lịch.
 */
export default function ApplicationInfoTab({
  application, submission, onSubmissionChange, publicId, candidateName, snapshotQuery, historyQuery, onDeleted, onInterview,
}) {
  const snapshot = snapshotQuery.data
  const history = historyQuery.data || []
  // Lần nộp cũ chỉ để xem: không ra quyết định, không có thư/ghi chú của lần đó.
  const readOnly = Boolean(submission)
  const record = submission || application
  const source = application?.campaign_channel_label
    ? m.employer_workspace_app_campaign_channel({ channel: application.campaign_channel_label })
    : SOURCE_LABELS[application?.source] || application?.source || m.employer_workspace_app_source_direct()

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(400px,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Panel title={m.employer_workspace_app_status_title()} bodyClassName="flex flex-col gap-4">
          {record && <StatusStepper application={record} />}
          {application && !readOnly && <TrustAlert application={application} />}
          {application && !readOnly && (
            // Trái: chuyển trạng thái; phải: thao tác với ứng viên, ngăn bằng đường kẻ.
            <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-0">
              <div className="flex min-w-0 flex-col gap-2 sm:pr-5">
                <p className={EYEBROW}>{m.employer_workspace_app_move_to()}</p>
                <ApplicationDecisionBar
                  application={application}
                  candidateName={candidateName}
                  pendingNotice={pendingNoticeOf(history)}
                  onInterview={onInterview}
                />
              </div>
              <div className="flex min-w-0 flex-col items-stretch gap-1 border-t border-dashed border-line pt-4 sm:border-t-0 sm:border-l sm:border-solid sm:pt-0 sm:pl-5 [&_.ds-btn]:justify-start">
                <p className={EYEBROW}>{m.employer_workspace_app_candidate_actions()}</p>
                <MessageCandidateButton application={application} variant="ghost" block />
                <SaveToTalentPoolButton application={application} candidateName={candidateName} variant="ghost" block />
                {!application.candidate_blocked && (
                  <BlockCandidateButton
                    application={application}
                    candidateName={candidateName}
                    label={m.employer_workspace_app_block()}
                    variant="ghost"
                    block
                  />
                )}
                {TERMINAL_APPLICATION_STATUSES.includes(application.status) && (
                  <DeleteApplicationsButton
                    variant="ghost"
                    block
                    publicIds={[application.public_id]}
                    title={m.employer_workspace_app_delete_one_title({ name: candidateName })}
                    label={m.employer_workspace_app_delete_one()}
                    onDeleted={onDeleted}
                  />
                )}
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title={m.employer_workspace_app_application_info()}
          actions={application && <SubmissionSwitcher application={application} value={submission?.public_id || ''} onChange={onSubmissionChange} />}
          bodyClassName="flex flex-col gap-4"
        >
          {submission && (
            <Alert
              tone="info"
              title={m.employer_workspace_app_viewing_old({ date: formatDate(submission.applied_at) })}
              action={<Button size="sm" variant="ghost" onClick={() => onSubmissionChange(null)}>{m.employer_workspace_app_back_to_latest()}</Button>}
            />
          )}
          {!snapshot && <SkeletonText lines={4} />}
          {snapshot && (
            <DescriptionList
              layout="inline"
              items={[
                { key: 'job', label: m.employer_workspace_app_job(), value: application?.job_title },
                { key: 'applied', label: m.employer_workspace_app_applied_date(), value: formatDateTime(snapshot.applied_at || snapshot.submitted_at || record?.applied_at) },
                !readOnly && application?.last_reminded_at && {
                  key: 'reminded',
                  label: m.employer_workspace_app_awaiting_response(),
                  value: m.employer_workspace_app_reminded({ date: formatDateTime(application.last_reminded_at) }),
                },
                !readOnly && application && { key: 'source', label: m.employer_workspace_app_source(), value: source },
                {
                  key: 'location',
                  label: m.employer_workspace_app_preferred_location(),
                  value: snapshot.preferred_location_names?.join(', ') || m.employer_workspace_app_no_requirement(),
                },
                {
                  key: 'ai',
                  label: m.employer_workspace_app_ai_analysis(),
                  value: snapshot.allow_ai_analysis ? m.employer_workspace_app_ai_consented() : m.employer_workspace_app_ai_no_consent(),
                },
                !readOnly && application?.cover_letter && {
                  key: 'cover',
                  label: m.employer_workspace_app_cover_letter(),
                  value: <TextBlock>{application.cover_letter}</TextBlock>,
                  full: true,
                },
                !readOnly && application?.candidate_note && {
                  key: 'note',
                  label: m.employer_workspace_app_candidate_note(),
                  value: <TextBlock>{application.candidate_note}</TextBlock>,
                  full: true,
                },
              ]}
            />
          )}
        </Panel>

        <Panel title={m.employer_workspace_app_history()}>
          <ApplicationHistoryTimeline
            items={history}
            loading={historyQuery.isLoading}
            error={historyQuery.error}
            onRetry={() => historyQuery.refetch()}
          />
        </Panel>
      </div>

      {/* CV chiếm trọn cột phải và dính khi cuộn cột trái. */}
      <div className="min-w-0 lg:sticky lg:top-0">
        <ApplicationCvPreview
          candidateName={candidateName}
          selectedApplication={application}
          snapshot={snapshot}
          selectedPublicId={submission?.public_id || publicId}
          loading={snapshotQuery.isLoading}
          error={snapshotQuery.error}
          onRetry={() => snapshotQuery.refetch()}
        />
      </div>
    </div>
  )
}
