import { useQuery } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon, EllipsisIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import {
  applicationKeys,
  ApplicationStatusBadge,
  getApplicationHistory,
  getRecruiterApplicationSnapshot,
} from '@/entities/application/application'
import { FitScoreChip } from '@/entities/application/job-fit'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDate } from '@/shared/lib/format'
import { Avatar, IconButton, LoadingState, Menu, Sheet, SheetTitle, SkeletonText, Tabs } from '@/shared/ui/core'
import { candidateNameOf } from '../model/application-workspace'
import { canScheduleInterview, useApplicationInterviews } from '../model/interview-rounds'
import ApplicationAssessmentSection from './ApplicationAssessmentSection'
import ApplicationInfoTab from './ApplicationInfoTab'
import ApplicationInterviewsTab from './ApplicationInterviewsTab'
import ApplicationJobHistoryTab from './ApplicationJobHistoryTab'
import ApplicationReviewsSection from './ApplicationReviewsSection'
import InterviewBadge from './InterviewBadge'

// Tab Đánh giá AI tải khi mở, dùng chung chunk với Sheet mức phù hợp ở trang tin/chiến dịch.
const ApplicationMatchDetail = lazy(() => import('@/features/employer/candidate/view-application-match').then((module) => ({ default: module.ApplicationMatchDetail })))

/** Snapshot and history of the shown submission (shared cache with the workspace hook). */
function useSubmissionData(publicId) {
  const snapshotQuery = useQuery({
    queryKey: applicationKeys.recruiterSnapshot(publicId),
    queryFn: () => getRecruiterApplicationSnapshot(publicId),
    enabled: Boolean(publicId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
  const historyQuery = useQuery({
    queryKey: applicationKeys.history(publicId),
    queryFn: () => getApplicationHistory(publicId),
    enabled: Boolean(publicId),
  })
  return { snapshotQuery, historyQuery }
}

/** ‹ 3 / 20 › trong danh sách đang xem (phím ←/→ cũng chuyển). */
function SiblingNav({ workspace, tab }) {
  const { previousApplication, nextApplication } = workspace
  if (workspace.view !== 'list' || workspace.position <= 0) return null
  return (
    <span className="inline-flex items-center gap-0.5 text-[13px] text-fg-subtle tabular-nums">
      <IconButton size="sm" label={m.employer_workspace_app_previous()} disabled={!previousApplication} onClick={() => workspace.openApplication(previousApplication, tab)}>
        <ChevronLeftIcon aria-hidden />
      </IconButton>
      <span className="max-sm:hidden">{workspace.position} / {workspace.applicationCount}</span>
      <IconButton size="sm" label={m.employer_workspace_app_next()} disabled={!nextApplication} onClick={() => workspace.openApplication(nextApplication, tab)}>
        <ChevronRightIcon aria-hidden />
      </IconButton>
    </span>
  )
}

/**
 * Chi tiết hồ sơ trên Sheet phủ vùng nội dung: đầu Sheet gọn (tên, trạng thái, tin, vài dữ
 * kiện chính, ‹ ›, menu thêm), dưới là các tab Thông tin, Đánh giá AI, Lịch sử ứng tuyển, Nhận
 * xét, Phỏng vấn.
 */
export default function ApplicationDetailDrawer({ workspace }) {
  const { activeTab, previousApplication, nextApplication, scheduleInterview } = workspace
  const open = Boolean(workspace.selectedPublicId)
  // Giữ hồ sơ vừa đóng để nội dung còn nguyên trong lúc Sheet trượt ra.
  const [shown, setShown] = useState({ id: workspace.selectedPublicId, application: workspace.selectedApplication })
  if (open && (shown.id !== workspace.selectedPublicId || shown.application !== workspace.selectedApplication)) {
    setShown({ id: workspace.selectedPublicId, application: workspace.selectedApplication })
  }
  const { id: selectedPublicId, application } = shown
  // Lần nộp cũ đang xem, chỉ của hồ sơ đang mở: chuyển hồ sơ là về lần mới nhất.
  const [olderSubmission, setOlderSubmission] = useState({ of: '', item: null })
  const submission = olderSubmission.of === selectedPublicId ? olderSubmission.item : null
  const setSubmission = (item) => setOlderSubmission({ of: selectedPublicId, item })
  const { snapshotQuery, historyQuery } = useSubmissionData(submission?.public_id || selectedPublicId)
  const snapshot = snapshotQuery.data
  const candidateName = snapshot?.contact_name || candidateNameOf(application)
  const openJobs = application?.candidate_open_jobs || 1
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const canSchedule = Boolean(scheduleInterview) && canScheduleInterview(application, connectEnabled)
  const { rounds } = useApplicationInterviews(selectedPublicId, { enabled: open && canSchedule })
  // Thêm vòng mở thẳng form; lưu xong Sheet sang tab Phỏng vấn để thấy vòng vừa gửi.
  // Đổi giờ một vòng nằm trên chính vòng đó (tab Phỏng vấn, thẻ chat).
  const scheduleNext = (target = application, moveOnly) => scheduleInterview(target, {
    roundNumber: rounds.length + 1,
    moveOnly,
    onDone: () => workspace.setTab('interviews'),
  })

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (target instanceof HTMLElement && target.closest('[role="tablist"], [role="menu"], [role="radiogroup"]')) return
      if (event.key === 'ArrowLeft' && previousApplication) workspace.openApplication(previousApplication, activeTab)
      if (event.key === 'ArrowRight' && nextApplication) workspace.openApplication(nextApplication, activeTab)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeTab, nextApplication, open, previousApplication, workspace])

  const tabs = [
    {
      value: 'info',
      label: m.employer_workspace_app_tab_info(),
      content: (
        <ApplicationInfoTab
          application={application}
          submission={submission}
          onSubmissionChange={setSubmission}
          publicId={selectedPublicId}
          candidateName={candidateName}
          snapshotQuery={snapshotQuery}
          historyQuery={historyQuery}
          onDeleted={workspace.closeApplication}
          onInterview={scheduleInterview ? (target, moveOnly) => scheduleNext(target, moveOnly) : undefined}
        />
      ),
    },
    application?.ai_match_status && {
      value: 'ai',
      label: m.employer_workspace_app_tab_ai(),
      content: <Suspense fallback={<LoadingState fill delay={300} fallback={<SkeletonText lines={6} />} />}><ApplicationMatchDetail application={application} /></Suspense>,
    },
    application && {
      value: 'history',
      label: m.employer_workspace_app_tab_history(),
      content: <ApplicationJobHistoryTab application={application} onOpen={(item) => workspace.openApplication(item)} />,
    },
    {
      value: 'comments',
      label: m.employer_workspace_app_tab_comments(),
      content: (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <ApplicationReviewsSection publicId={selectedPublicId} />
          {application && <ApplicationAssessmentSection key={selectedPublicId} application={application} />}
        </div>
      ),
    },
    application && {
      value: 'interviews',
      label: m.employer_workspace_app_tab_interviews(),
      content: <ApplicationInterviewsTab application={application} candidateName={candidateName} onSchedule={scheduleInterview} />,
    },
  ].filter(Boolean)
  const tab = tabs.some((item) => item.value === activeTab) ? activeTab : 'info'
  const facts = [
    snapshot?.contact_email || application?.candidate_email || m.employer_workspace_app_no_email(),
    snapshot?.contact_phone,
    application && m.employer_workspace_app_submitted_on({ date: formatDate(application.applied_at) }),
  ].filter(Boolean)

  const header = (
    <div className="flex min-w-0 items-start gap-3">
      <Avatar name={candidateName} size="lg" className="max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <SheetTitle className="ds-dialog__title m-0 truncate">{candidateName}</SheetTitle>
          {application && <ApplicationStatusBadge status={application.status} />}
          {application && <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />}
        </div>
        <p className="m-0 mt-0.5 truncate text-sm text-fg-muted">{application?.job_title || m.employer_workspace_app_inspector_title()}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-fg-subtle">
          {facts.map((fact) => <span key={fact} className="min-w-0 break-all">{fact}</span>)}
          {application && (
            <InterviewBadge
              application={application}
              onOpen={() => workspace.setTab('interviews')}
              onSchedule={canSchedule ? () => scheduleNext() : undefined}
            />
          )}
        </div>
      </div>
    </div>
  )

  const actions = (
    <div className="flex shrink-0 items-center gap-1">
      <SiblingNav workspace={workspace} tab={tab} />
      <Menu
        trigger={<IconButton size="sm" label={m.employer_workspace_app_more_actions()}><EllipsisIcon aria-hidden /></IconButton>}
        items={[
          canSchedule && {
            key: 'schedule',
            label: rounds.length ? m.interview_add_round() : m.interview_schedule(),
            onSelect: () => scheduleNext(),
          },
          openJobs > 1 && application?.candidate_public_id && {
            key: 'candidate',
            label: m.employer_workspace_app_open_jobs({ count: openJobs }),
            onSelect: () => workspace.setListFilters({ candidate: application.candidate_public_id, job: '', campaign: '' }),
          },
          {
            key: 'new-tab',
            label: m.employer_workspace_app_open_new_tab(),
            href: employerAppPath(`/ho-so-ung-tuyen?application=${encodeURIComponent(selectedPublicId)}`),
          },
        ]}
      />
    </div>
  )

  return (
    <Sheet
      open={open}
      onClose={workspace.closeApplication}
      size="content"
      flush
      header={header}
      actions={actions}
    >
      <div className="min-h-full bg-canvas" data-testid="application-inspector">
        <Tabs
          ariaLabel={m.employer_workspace_app_tabs()}
          items={tabs}
          value={tab}
          onChange={workspace.setTab}
          listClassName="sticky top-0 z-10 bg-surface px-4 sm:px-5"
          panelClassName="p-4 sm:p-5"
        />
      </div>
    </Sheet>
  )
}
