import { CalendarOutlined, CloseOutlined, ExportOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Drawer, Select } from 'antd'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  applicationKeys,
  getApplicationHistory,
  getRecruiterApplicationSnapshot,
  getRecruiterApplicationSubmissions,
} from '@/entities/application/application'
import { FitScoreChip } from '@/entities/application/job-fit'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import FolderTabs from '@/shared/ui/folder-tabs/FolderTabs'
import { formatApplicationDate, initialsOf } from '../model/application-workspace'
import { canScheduleInterview, useApplicationInterviews } from '../model/interview-rounds'
import ApplicationAssessmentSection from './ApplicationAssessmentSection'
import ApplicationInfoTab from './ApplicationInfoTab'
import ApplicationInterviewsTab from './ApplicationInterviewsTab'
import ApplicationReviewsSection from './ApplicationReviewsSection'
import { StatusPill } from './ApplicationTable'
import InterviewBadge from './InterviewBadge'
import MessageCandidateButton from './MessageCandidateButton'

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
  const options = [
    { value: '', label: m.employer_workspace_app_submission_latest({ number }) },
    ...previous.map((item, index) => ({
      value: item.public_id,
      label: `${m.employer_workspace_app_submission({ number: number - index - 1 })} · ${formatApplicationDate(item.applied_at)}`,
    })),
  ]
  return (
    <Select
      size="small"
      aria-label={m.employer_workspace_app_previous_submissions()}
      loading={query.isLoading}
      value={value}
      options={options}
      popupMatchSelectWidth={false}
      onChange={(next) => onChange(next ? previous.find((item) => item.public_id === next) : null)}
    />
  )
}

// Tab Đánh giá AI tải khi mở, dùng chung chunk với drawer mức phù hợp ở trang tin/chiến dịch.
const ApplicationMatchDetail = lazy(() => import('@/features/employer/candidate/view-application-match').then((module) => ({ default: module.ApplicationMatchDetail })))

/**
 * Vị trí vùng nội dung bên phải sidebar (`[data-workspace-main]` của layout), theo dõi khi
 * sidebar thu/mở hay cửa sổ đổi cỡ. `null` khi không có vùng này (trang ngoài layout, test).
 */
function useWorkspaceFrame() {
  const [frame, setFrame] = useState(null)
  useEffect(() => {
    const main = document.querySelector('[data-workspace-main]')
    if (!main || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      const rect = main.getBoundingClientRect()
      setFrame({ top: Math.round(rect.top), width: Math.round(rect.width) })
    }
    // ResizeObserver đo ngay lần đầu khi bắt đầu theo dõi.
    const observer = new ResizeObserver(measure)
    observer.observe(main)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  return frame
}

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

/**
 * Chi tiết hồ sơ trượt từ phải: ứng viên ở trên, dưới là các tab Thông tin ứng tuyển,
 * Đánh giá AI, Bình luận, Phỏng vấn. ‹ › (và phím ←/→) chuyển hồ sơ trong danh sách.
 */
export default function ApplicationDetailDrawer({ workspace }) {
  const { activeTab, previousApplication, nextApplication } = workspace
  const open = Boolean(workspace.selectedPublicId)
  // Giữ hồ sơ vừa đóng để nội dung còn nguyên trong lúc drawer trượt ra.
  const [shown, setShown] = useState({ id: workspace.selectedPublicId, application: workspace.selectedApplication })
  if (open && (shown.id !== workspace.selectedPublicId || shown.application !== workspace.selectedApplication)) {
    setShown({ id: workspace.selectedPublicId, application: workspace.selectedApplication })
  }
  const { id: selectedPublicId, application } = shown
  const frame = useWorkspaceFrame()
  // Lần nộp cũ đang xem, chỉ của hồ sơ đang mở: chuyển hồ sơ là về lần mới nhất.
  const [olderSubmission, setOlderSubmission] = useState({ of: '', item: null })
  const submission = olderSubmission.of === selectedPublicId ? olderSubmission.item : null
  const setSubmission = (item) => setOlderSubmission({ of: selectedPublicId, item })
  const shownId = submission?.public_id || selectedPublicId
  const { snapshotQuery, historyQuery } = useSubmissionData(shownId)
  const snapshot = snapshotQuery.data
  const candidateName = snapshot?.contact_name
    || application?.candidate_name
    || application?.candidate_email
    || m.employer_workspace_app_candidate_fallback()
  const email = snapshot?.contact_email || application?.candidate_email
  const openJobs = application?.candidate_open_jobs || 1
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const { scheduleInterview } = workspace
  const canSchedule = Boolean(scheduleInterview) && canScheduleInterview(application, connectEnabled)
  const { rounds } = useApplicationInterviews(selectedPublicId, { enabled: open && canSchedule })
  // Thêm vòng mở thẳng form; lưu xong drawer sang tab Phỏng vấn để thấy vòng vừa gửi.
  // Đổi giờ một vòng nằm trên chính vòng đó (tab Phỏng vấn, thẻ chat).
  const scheduleFromHeader = () => scheduleInterview(application, {
    roundNumber: rounds.length + 1,
    onDone: () => workspace.setTab('interviews'),
  })
  const moveToInterview = (target, moveOnly) => scheduleInterview(target, {
    roundNumber: rounds.length + 1,
    moveOnly,
    onDone: () => workspace.setTab('interviews'),
  })

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (event.key === 'ArrowLeft' && previousApplication) workspace.openApplication(previousApplication, activeTab)
      if (event.key === 'ArrowRight' && nextApplication) workspace.openApplication(nextApplication, activeTab)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeTab, nextApplication, open, previousApplication, workspace])

  const tabs = [
    {
      key: 'info',
      label: m.employer_workspace_app_tab_info(),
      children: (
        <ApplicationInfoTab
          application={application}
          submission={submission}
          publicId={selectedPublicId}
          candidateName={candidateName}
          snapshotQuery={snapshotQuery}
          historyQuery={historyQuery}
          onDeleted={workspace.closeApplication}
          onInterview={scheduleInterview ? moveToInterview : undefined}
        />
      ),
    },
    application?.ai_match_status && {
      key: 'ai',
      label: m.employer_workspace_app_tab_ai(),
      children: <section className="aw-card aw-card--narrow"><Suspense fallback={null}><ApplicationMatchDetail application={application} /></Suspense></section>,
    },
    {
      key: 'comments',
      label: m.employer_workspace_app_tab_comments(),
      children: (
        <div className="aw-two-col">
          <div className="aw-card"><ApplicationReviewsSection publicId={selectedPublicId} /></div>
          {application && <div className="aw-card"><ApplicationAssessmentSection key={selectedPublicId} application={application} /></div>}
        </div>
      ),
    },
    application && {
      key: 'interviews',
      label: m.employer_workspace_app_tab_interviews(),
      children: <ApplicationInterviewsTab application={application} candidateName={candidateName} onSchedule={scheduleInterview} />,
    },
  ].filter(Boolean)
  const tab = tabs.some((item) => item.key === activeTab) ? activeTab : 'info'

  return (
    <Drawer
      open={open}
      onClose={workspace.closeApplication}
      placement="right"
      // Panel phủ đúng vùng nội dung (sát mép sidebar, dưới thanh trên cùng); lớp mờ phủ phần còn lại.
      size={frame ? frame.width : '100%'}
      closable={false}
      destroyOnHidden
      className="aw-drawer"
      rootClassName="aw-drawer-root"
      rootStyle={frame ? { '--aw-drawer-top': `${frame.top}px` } : undefined}
      styles={{ body: { padding: 0 } }}
      aria-labelledby="application-drawer-title"
    >
      <div className="aw-drawer__inner" data-testid="application-inspector">
        <header className="aw-drawer__head">
          <div className="aw-drawer__bar">
            <span className="aw-drawer__crumb">{application?.job_title || m.employer_workspace_app_inspector_title()}</span>
            {workspace.view === 'list' && workspace.position > 0 && (
              <span className="aw-drawer__nav">
                <Button icon={<LeftOutlined />} aria-label={m.employer_workspace_app_previous()} disabled={!previousApplication} onClick={() => workspace.openApplication(previousApplication, tab)} />
                <span>{workspace.position} / {workspace.applicationCount}</span>
                <Button icon={<RightOutlined />} aria-label={m.employer_workspace_app_next()} disabled={!nextApplication} onClick={() => workspace.openApplication(nextApplication, tab)} />
              </span>
            )}
            <Link className="aw-drawer__open" to={employerAppPath(`/ho-so-ung-tuyen?application=${encodeURIComponent(selectedPublicId)}`)} target="_blank" rel="noreferrer">
              <ExportOutlined aria-hidden /> <span className="max-sm:hidden">{m.employer_workspace_app_open_new_tab()}</span>
            </Link>
            <Button type="text" icon={<CloseOutlined />} aria-label={m.employer_workspace_app_close()} onClick={workspace.closeApplication} />
          </div>
          <div className="aw-drawer__who">
            <span className="aw-avatar aw-avatar--lg" aria-hidden>{initialsOf(candidateName)}</span>
            <div className="min-w-0 flex-1">
              <div className="aw-drawer__name">
                <h2 id="application-drawer-title">{candidateName}</h2>
                {application && <StatusPill status={application.status} />}
                {application && <FitScoreChip status={application.ai_match_status} score={application.ai_match_score} level={application.ai_match_level} />}
              </div>
              <p className="aw-drawer__meta">
                {[email || m.employer_workspace_app_no_email(), snapshot?.contact_phone].filter(Boolean).join(' · ')}
              </p>
              <div className="aw-drawer__meta">
                {application && <SubmissionSwitcher application={application} value={submission?.public_id || ''} onChange={setSubmission} />}
                {application && <span>{m.employer_workspace_app_submitted_on({ date: formatApplicationDate(application.applied_at, true) })}</span>}
                {application && (
                  <InterviewBadge
                    application={application}
                    onOpen={() => workspace.setTab('interviews')}
                    onSchedule={canSchedule ? scheduleFromHeader : undefined}
                  />
                )}
                {openJobs > 1 && application?.candidate_public_id && (
                  <button
                    type="button"
                    className="aw-link"
                    onClick={() => workspace.setListFilters({ candidate: application.candidate_public_id, job: '', campaign: '' })}
                  >
                    {m.employer_workspace_app_open_jobs({ count: openJobs })}
                  </button>
                )}
              </div>
            </div>
            <div className="aw-drawer__actions">
              <MessageCandidateButton application={application} />
              {canSchedule && (
                <Button icon={<CalendarOutlined />} onClick={scheduleFromHeader}>
                  {rounds.length ? m.interview_add_round() : m.interview_schedule()}
                </Button>
              )}
            </div>
          </div>
        </header>
        {submission && (
          <Alert
            banner
            type="info"
            title={m.employer_workspace_app_viewing_old({ date: formatApplicationDate(submission.applied_at) })}
            action={<Button size="small" type="link" onClick={() => setSubmission(null)}>{m.employer_workspace_app_back_to_latest()}</Button>}
          />
        )}
        <div className="aw-drawer__body">
          <FolderTabs
            plain
            destroyInactive
            idPrefix="application-drawer"
            ariaLabel={m.employer_workspace_app_tabs()}
            items={tabs}
            activeKey={tab}
            onChange={workspace.setTab}
          />
        </div>
      </div>
    </Drawer>
  )
}
