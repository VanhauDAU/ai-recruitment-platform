import {
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons'
import { Avatar } from 'antd'
import { Link } from 'react-router'
import {
  EMPLOYER_CAPABILITIES,
  EmployerReadinessGateState,
} from '@/entities/account/employer-profile'
import {
  connectPath,
  interviewModeLabel,
  interviewStatusTag,
} from '@/entities/messaging/conversation'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import dayjs from '@/shared/lib/dayjs'

const numberFormatter = new Intl.NumberFormat(getIntlLocale())
const formatCount = (value) => numberFormatter.format(Number(value) || 0)

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim())
}

function initials(name) {
  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  return words.slice(-2).map((word) => word[0]).join('').toUpperCase() || 'UV'
}

function interviewDateLabel(value) {
  const date = dayjs(value)
  if (!date.isValid()) return '—'
  if (date.isSame(dayjs(), 'day')) return m.employer_workspace_dash_task_due_today()
  return date.format('DD/MM')
}

function formatDueBadge(task) {
  const now = dayjs()
  const dueAt = dayjs(task.due_at)
  if (task.kind === 'job_expiring' || task.kind === 'campaign_ending') {
    const days = dayjs(task.due_date).startOf('day').diff(now.startOf('day'), 'day')
    return days <= 0
      ? m.employer_workspace_dash_task_due_today()
      : m.employer_workspace_dash_task_due_days({ days })
  }
  const hours = Math.max(1, Math.ceil(dueAt.diff(now, 'minute') / 60))
  if (hours < 24) return m.employer_workspace_dash_task_due_hours({ hours })
  return m.employer_workspace_dash_task_due_days({ days: Math.ceil(hours / 24) })
}

function resolveTaskPresentation(task, canAccessCandidateData) {
  switch (task.kind) {
    case 'job_expiring':
      return {
        label: m.employer_workspace_dash_task_job_expiring(),
        actionLabel: m.employer_workspace_dash_task_action_job(),
        to: employerAppPath(`/tin-tuyen-dung/${task.subject_public_id}`),
      }
    case 'campaign_ending':
      return {
        label: m.employer_workspace_dash_task_campaign_ending(),
        actionLabel: m.employer_workspace_dash_task_action_campaign(),
        to: employerAppPath(`/chien-dich/${task.subject_public_id}`),
      }
    case 'interview_decision_due':
      return {
        label: m.employer_workspace_dash_task_interview_decision({ count: formatCount(task.count) }),
        actionLabel: m.employer_workspace_dash_task_action_cv(),
        to: canAccessCandidateData
          ? employerAppPath(`/ho-so-ung-tuyen?job=${encodeURIComponent(task.subject_public_id)}&status=interviewed`)
          : employerAppPath(`/tin-tuyen-dung/${task.subject_public_id}?active_tab=apply_cv`),
      }
    default:
      return {
        label: m.employer_workspace_dash_task_app_response_due({ count: formatCount(task.count) }),
        actionLabel: m.employer_workspace_dash_task_action_cv(),
        to: canAccessCandidateData
          ? employerAppPath(`/ho-so-ung-tuyen?job=${encodeURIComponent(task.subject_public_id)}&scope=unanswered`)
          : employerAppPath(`/tin-tuyen-dung/${task.subject_public_id}?active_tab=apply_cv`),
      }
  }
}

function InterviewCard({
  interviews = [],
  canAccessCandidateData,
  readiness,
  readinessChecking,
  readinessError,
  onRetryReadiness,
}) {
  return (
    <section
      className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_35px_-26px_rgba(15,23,42,.45)] sm:p-5"
      aria-labelledby="dashboard-interviews-title"
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-[180px] flex-1 items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
            <CalendarOutlined />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 id="dashboard-interviews-title" className="whitespace-nowrap text-[15px] font-black text-slate-900 sm:text-base">
                {m.employer_workspace_dash_interviews_title()}
              </h2>
              {canAccessCandidateData && interviews.length > 0 && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-700">
                  {formatCount(interviews.length)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {m.employer_workspace_dash_interviews_description()}
            </p>
          </div>
        </div>
        <Link
          to={connectPath('employer')}
          className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-1 text-xs font-bold !text-slate-600 transition employer-dash-hover-text"
        >
          {m.employer_workspace_dash_interviews_open_connect()} <ArrowRightOutlined />
        </Link>
      </div>

      {!canAccessCandidateData ? (
        <EmployerReadinessGateState
          compact
          capability={EMPLOYER_CAPABILITIES.CANDIDATE_DATA}
          checking={readinessChecking}
          error={readinessError}
          readiness={readiness}
          onRetry={onRetryReadiness}
        />
      ) : interviews.length === 0 ? (
        <div className="dash-empty-box">
          <CalendarOutlined className="text-2xl text-slate-300" />
          <p className="text-xs font-medium text-slate-500">
            {m.employer_workspace_dash_interviews_empty()}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {interviews.map((item) => {
            const ongoing = item.timing_state === 'ongoing'
            const statusMeta = interviewStatusTag(item.status)
            const statusTone = statusMeta.tone === 'accent' ? 'emerald' : statusMeta.tone === 'danger' ? 'red' : 'slate'
            const timeText = dayjs(item.starts_at).format('HH:mm')
            const dateText = interviewDateLabel(item.starts_at)

            return (
              <div key={item.public_id} className="space-y-2 py-3 first:pt-1 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className={`flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-center ${ongoing ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-slate-50/80'}`}>
                    <strong className="text-xs font-bold tabular-nums text-slate-900">{timeText}</strong>
                    <span className="text-[10px] font-medium text-slate-500">{dateText}</span>
                  </div>
                  <Avatar size={30} src={item.candidate_avatar_url || undefined} className="!shrink-0 !bg-slate-200 !text-[11px] !font-bold !text-slate-700">
                    {initials(item.candidate_name)}
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900">{item.candidate_name}</span>
                      {ongoing ? (
                        <span className="ws-pill ws-tone-emerald">{m.employer_workspace_dash_interviews_ongoing()}</span>
                      ) : (
                        <span className={`ws-pill ws-tone-${statusTone}`}>{statusMeta.label}</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {item.job_title} · {interviewModeLabel(item.mode)}
                      {item.location ? ` · ${item.location}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {isSafeHttpUrl(item.meeting_url) && (
                    <a
                      href={item.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 !bg-white px-2.5 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-50"
                    >
                      <VideoCameraOutlined aria-hidden="true" /> {m.employer_workspace_dash_interviews_join()}
                    </a>
                  )}
                  <Link
                    to={connectPath('employer', item.conversation_public_id)}
                    className="inline-flex h-7 items-center justify-center rounded-lg border border-slate-200 !bg-slate-50 px-2.5 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-100 hover:!text-slate-900"
                  >
                    {m.employer_workspace_dash_interviews_thread()}
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function DueTasksCard({ tasks = [], canAccessCandidateData = false }) {
  return (
    <section
      className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_35px_-26px_rgba(15,23,42,.45)] sm:p-5"
      aria-labelledby="dashboard-tasks-title"
    >
      <div className="mb-3.5 flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
            <ClockCircleOutlined />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 id="dashboard-tasks-title" className="whitespace-nowrap text-[15px] font-black text-slate-900 sm:text-base">
                {m.employer_workspace_dash_tasks_title()}
              </h2>
              {tasks.length > 0 && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-700">
                  {formatCount(tasks.length)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {m.employer_workspace_dash_tasks_description()}
            </p>
          </div>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="dash-empty-box">
          <CheckCircleOutlined className="text-2xl text-slate-300" />
          <p className="text-xs font-medium text-slate-500">
            {m.employer_workspace_dash_tasks_empty()}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {tasks.map((task) => {
            const meta = resolveTaskPresentation(task, canAccessCandidateData)
            const dueBadge = formatDueBadge(task)
            const tone = task.urgency === 'high' ? 'amber' : 'slate'

            return (
              <div key={task.id} className="space-y-1.5 py-3 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`ws-pill ws-tone-${tone}`}>{dueBadge}</span>
                  <span className="text-xs font-semibold text-slate-600">{meta.label}</span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
                    {task.subject_title}
                  </p>
                  <Link
                    to={meta.to}
                    className="inline-flex h-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 !bg-slate-50 px-2.5 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-100 hover:!text-slate-900"
                  >
                    {meta.actionLabel}
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default function UpcomingScheduleAndTasksSection({
  interviews = [],
  dueTasks = [],
  canAccessCandidateData = false,
  readiness,
  readinessChecking = false,
  readinessError = false,
  onRetryReadiness,
}) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <InterviewCard
        interviews={interviews}
        canAccessCandidateData={canAccessCandidateData}
        readiness={readiness}
        readinessChecking={readinessChecking}
        readinessError={readinessError}
        onRetryReadiness={onRetryReadiness}
      />
      <DueTasksCard
        tasks={dueTasks}
        canAccessCandidateData={canAccessCandidateData}
      />
    </div>
  )
}
