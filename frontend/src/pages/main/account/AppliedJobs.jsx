import { CalendarOutlined, CheckOutlined, DownOutlined, FileTextOutlined, InfoCircleOutlined, LeftOutlined, MessageOutlined, RightOutlined, StopOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Button, Empty, Pagination, Skeleton, Tooltip } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CANDIDATE_APPLICATION_FILTERS, applicationKeys, getCandidateApplications, useApplicationRules } from '@/entities/application/application'
import { useStartConversation } from '@/entities/messaging/conversation'
import { interviewShortDate, interviewStatusTag } from '@/entities/messaging/interview'
import { useSiteSettings } from '@/entities/system/site-settings'
import { CandidateApplicationActions } from '@/features/main/application/manage-candidate-application'
import { m } from '@/shared/config/i18n'
import { MASCOT_SCENES, MascotEmpty } from '@/shared/ui/mascot'
import { LoadingState } from '@/shared/ui/core'
import {
  APPLICATION_STAGES,
  buildApplicationTimeline,
  formatAppliedJobTime,
  getApplicationHeadline,
  getCompletedStageCount,
  getStoppedStageIndex,
} from './model/applied-job-presentation'
import './applied-jobs.css'

const FILTERS = [['all', 'Tất cả'], ...CANDIDATE_APPLICATION_FILTERS]
const PAGE_SIZE = 6

function RemindBanner() {
  const rules = useApplicationRules()
  const after = rules ? <strong>{rules.candidate_reminder_after_days} ngày</strong> : 'vài ngày'
  return (
    <div className="applied-jobs__banner">
      <p className="applied-jobs__banner-text">
        Bạn có thể nhấn nút <strong>&quot;Nhắc NTD&quot;</strong> nếu đã quá {after} từ lúc ứng tuyển mà vẫn
        chưa được NTD phản hồi. ProCV sẽ thay bạn gửi một lời nhắn chuyên nghiệp tới NTD.
      </p>
      <img src={MASCOT_SCENES.cvHelper} alt="" loading="lazy" />
    </div>
  )
}

function StatusFilters({ value, onChange }) {
  const trackRef = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    setEdges({
      start: track.scrollLeft <= 1,
      end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 1,
    })
  }, [])

  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  const scroll = (direction) => trackRef.current?.scrollBy({ left: direction * 200, behavior: 'smooth' })

  return (
    <div className="applied-jobs__filters">
      {!edges.start && (
        <button type="button" aria-label="Bộ lọc trước" onClick={() => scroll(-1)} className="applied-jobs__filter-arrow">
          <LeftOutlined />
        </button>
      )}
      <div
        ref={trackRef}
        onScroll={measure}
        className="applied-jobs__filter-track"
        role="tablist"
        aria-label="Lọc theo trạng thái hồ sơ"
      >
        {FILTERS.map(([status, label]) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={value === status}
            onClick={(event) => {
              onChange(status)
              event.currentTarget.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
            }}
            className="applied-jobs__filter"
          >
            {label}
          </button>
        ))}
      </div>
      {!edges.end && (
        <button type="button" aria-label="Bộ lọc tiếp theo" onClick={() => scroll(1)} className="applied-jobs__filter-arrow">
          <RightOutlined />
        </button>
      )}
    </div>
  )
}

function ApplicationProgress({ application }) {
  const completed = getCompletedStageCount(application)
  const stoppedAt = getStoppedStageIndex(application)
  return (
    <ol className="applied-job__steps" aria-label="Các bước xử lý hồ sơ">
      {APPLICATION_STAGES.map((stage, index) => {
        const done = index < completed
        const stopped = index === stoppedAt
        const modifier = done ? ' applied-job__step--done' : stopped ? ' applied-job__step--stopped' : ''
        return (
          <li key={stage.label} className={`applied-job__step${modifier}`} style={{ '--step': index }}>
            <span className="applied-job__dot">{done && <CheckOutlined />}{stopped && <StopOutlined />}</span>
            <span className="applied-job__step-label">
              {stopped ? 'NTD ngừng tuyển' : stage.label}
              {!stopped && stage.hint && (
                <Tooltip title={stage.hint}>
                  <InfoCircleOutlined aria-label={stage.hint} />
                </Tooltip>
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

// ProCV Connect: mở (hoặc mở lại) hội thoại với NTD của tin; hồ sơ đã rút thì không.
function MessageRecruiterButton({ application }) {
  const start = useStartConversation('candidate')
  const enabled = useSiteSettings().settings.connect_enabled === true
  // Rút CV hoặc đã báo Không phù hợp: hội thoại đóng, không mời nhắn tin.
  if (!enabled || !application.job_public_id || ['withdrawn', 'rejected'].includes(application.status)) return null
  if (application.recruiter_deleted) return null
  return (
    <Button size="small" icon={<MessageOutlined />} loading={start.isPending} onClick={() => start.mutate({ job: application.job_public_id })}>
      {m.connect_message_action()}
    </Button>
  )
}

function ApplicationCard({ application, expanded, onToggle }) {
  const headline = getApplicationHeadline(application)
  const timeline = buildApplicationTimeline(application)

  return (
    <article className="applied-job">
      <div className="applied-job__head">
        {application.company_logo_url
          ? <img src={application.company_logo_url} alt="" className="applied-job__logo" loading="lazy" />
          : <span className="applied-job__logo">{(application.company_name || '?').charAt(0).toUpperCase()}</span>}
        <div className="applied-job__info">
          {application.job_slug
            ? <Link to={`/viec-lam/${application.job_slug}`} className="applied-job__title">{application.job_title}</Link>
            : <span className="applied-job__title">{application.job_title}</span>}
          <p className="applied-job__company">{application.company_name}</p>
          <p className="applied-job__meta">
            <span><CalendarOutlined /> Ứng tuyển: {formatAppliedJobTime(application.applied_at)}</span>
            <span>
              <FileTextOutlined />{' '}
              {application.cv_public_id
                ? <Link to={`/cv/${application.cv_public_id}/xem`}>{application.submitted_cv_title}</Link>
                : application.submitted_cv_title}
            </span>
          </p>
        </div>
      </div>

      <div className="applied-job__status">
        <div className="applied-job__summary">
          <p className={`applied-job__headline applied-job__headline--${headline.tone}`}>
            {headline.text}
            {headline.time && <time> ({headline.time})</time>}
          </p>
          {application.next_interview && (
            <Link to={`/tai-khoan/lich-phong-van?itv=${application.next_interview.public_id}`} className="applied-job__interview">
              <CalendarOutlined aria-hidden />
              {m.interview_badge_candidate({
                time: interviewShortDate(application.next_interview.starts_at),
                status: interviewStatusTag(application.next_interview.display_status).label,
              })}
            </Link>
          )}
        </div>
        <div className="applied-job__actions">
          <MessageRecruiterButton application={application} />
          <CandidateApplicationActions application={application} />
        </div>
      </div>

      {application.recruiter_deleted && (
        <p className="applied-job__company"><InfoCircleOutlined /> {m.application_candidate_recruiter_deleted()}</p>
      )}

      <ApplicationProgress application={application} />

      {timeline.length > 0 && (
        <div className="applied-job__details">
          <button type="button" onClick={onToggle} aria-expanded={expanded} className="applied-job__details-toggle">
            Chi tiết tiến trình ứng tuyển
            <DownOutlined />
          </button>
          {expanded && (
            <ol className="applied-job__timeline">
              {timeline.map((item, index) => (
                <li key={`${item.status}-${item.occurred_at}`} className="applied-job__event">
                  {index === 0 && <span className="applied-job__latest">Mới nhất</span>}
                  <span className="applied-job__event-label">{item.label}</span>
                  <time>{formatAppliedJobTime(item.occurred_at, 'DD-MM-YYYY HH:mm:ss')}</time>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </article>
  )
}

export default function AppliedJobs() {
  const applicationsQuery = useQuery({ queryKey: applicationKeys.candidateList, queryFn: getCandidateApplications })
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchParams, setSearchParams] = useSearchParams()
  const listRef = useRef(null)
  // Chỉ tin đầu tiên mở sẵn; các tin sau đóng cho tới khi người dùng bấm mở.
  const [toggledIds, setToggledIds] = useState(() => new Set())

  if (applicationsQuery.isLoading) return <LoadingState delay={600} fallback={<Skeleton active paragraph={{ rows: 10 }} />} />

  // Earlier submissions replaced by a resubmission are history, not listed.
  const applications = (applicationsQuery.data || []).filter((item) => item.is_current !== false)
  const visible = statusFilter === 'all'
    ? applications
    : applications.filter((item) => item.status === statusFilter)
  // Trang trên URL để quay lại từ tin tuyển dụng vẫn đúng trang; trang vượt quá thì về trang cuối.
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const page = Math.min(Math.max(1, Number.parseInt(searchParams.get('page'), 10) || 1), pageCount)
  const pageItems = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function goToPage(next) {
    setSearchParams((params) => {
      if (next > 1) params.set('page', String(next))
      else params.delete('page')
      return params
    }, { replace: next === 1 })
  }

  function changePage(next) {
    goToPage(next)
    listRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  function changeFilter(status) {
    setStatusFilter(status)
    goToPage(1)
  }

  function toggle(publicId) {
    const next = new Set(toggledIds)
    if (next.has(publicId)) next.delete(publicId)
    else next.add(publicId)
    setToggledIds(next)
  }

  return (
    <section className="applied-jobs">
      <h1 className="applied-jobs__title">Việc làm đã ứng tuyển</h1>

      {!applications.length ? (
        <MascotEmpty className="py-6" scene="cvHelper" description="Bạn chưa ứng tuyển việc làm nào" />
      ) : (
        <>
          <RemindBanner />
          <StatusFilters value={statusFilter} onChange={changeFilter} />
          <div ref={listRef} className="applied-jobs__list">
            {pageItems.map((application, index) => (
              <ApplicationCard
                key={application.public_id}
                application={application}
                expanded={(index === 0) !== toggledIds.has(application.public_id)}
                onToggle={() => toggle(application.public_id)}
              />
            ))}
            {!visible.length && <Empty description="Không có hồ sơ nào ở trạng thái này" />}
          </div>
          {visible.length > PAGE_SIZE && (
            <Pagination
              className="applied-jobs__pagination"
              current={page}
              pageSize={PAGE_SIZE}
              total={visible.length}
              onChange={changePage}
              showSizeChanger={false}
            />
          )}
        </>
      )}
    </section>
  )
}
