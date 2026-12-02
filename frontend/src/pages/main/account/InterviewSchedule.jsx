import { CalendarOutlined, MessageOutlined } from '@ant-design/icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Skeleton } from 'antd'
import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { connectPath } from '@/entities/messaging/conversation'
import {
  downloadInterviewCalendar,
  getCandidateInterviews,
  InterviewStub,
  interviewKeys,
  isLiveInterview,
} from '@/entities/messaging/interview'
import { InterviewResponse } from '@/features/main/interview/respond-interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/connect-kit'
import './interview-schedule.css'

const TABS = [
  ['upcoming', m.interview_candidate_upcoming],
  ['past', m.interview_candidate_past],
]

function CalendarButton({ interview }) {
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('candidate', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })
  return <Button variant="muted" loading={download.isPending} onClick={() => download.mutate()}>{m.interview_add_to_calendar()}</Button>
}

/** One interview with the company, its answer buttons, the call link and a calendar file. */
function InterviewItem({ interview, focused }) {
  const ref = useRef(null)
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focused])
  const live = isLiveInterview(interview)
  const joinable = live && interview.mode === 'online' && interview.meeting_url
  return (
    <li ref={ref}>
      <InterviewStub
        interview={interview}
        title={interview.round_name}
        current={focused}
        viewer="candidate"
        actions={interview.actions?.respond
          ? <InterviewResponse interview={interview} conversationId={interview.conversation_public_id} />
          : (live && (
            <div className="iv-stub__actions">
              {joinable && <a className="pc-btn pc-btn--accent" href={interview.meeting_url} target="_blank" rel="noopener nofollow">{m.interview_join()}</a>}
              <CalendarButton interview={interview} />
            </div>
          ))}
      >
        <span className="iv-stub__line iv-schedule__job">
          {interview.company?.logo_url
            ? <img src={interview.company.logo_url} alt="" loading="lazy" />
            : <span aria-hidden className="iv-schedule__logo">{(interview.company?.name || '?').charAt(0)}</span>}
          <span>
            <Link to={`/viec-lam/${interview.job?.slug}`}>{interview.job?.title}</Link>
            {' · '}{interview.company?.name}
          </span>
        </span>
        {interview.conversation_public_id && (
          <Link className="iv-schedule__chat" to={connectPath('candidate', interview.conversation_public_id)}>
            <MessageOutlined aria-hidden /> {m.interview_open_chat()}
          </Link>
        )}
      </InterviewStub>
    </li>
  )
}

/** "Lịch phỏng vấn" trong tài khoản ứng viên: sắp tới / đã qua, trả lời ngay tại thẻ. */
export default function InterviewSchedule() {
  const [searchParams, setSearchParams] = useSearchParams()
  const when = searchParams.get('when') === 'past' ? 'past' : 'upcoming'
  const focusId = searchParams.get('itv') || ''
  const query = useQuery({
    queryKey: interviewKeys.candidate(when),
    queryFn: () => getCandidateInterviews(when),
  })
  const interviews = query.data || []

  const pick = (next) => setSearchParams(next === 'past' ? { when: 'past' } : {}, { replace: true })

  return (
    <section className="iv-schedule" aria-labelledby="interview-schedule-title">
      <header className="iv-schedule__head">
        <h1 id="interview-schedule-title">{m.interview_candidate_title()}</h1>
        <p>{m.interview_candidate_hint()}</p>
      </header>
      <div className="iv-schedule__tabs" role="tablist" aria-label={m.interview_candidate_title()}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={when === key} onClick={() => pick(key)}>
            {label()}
          </button>
        ))}
      </div>
      {query.isLoading && <Skeleton active paragraph={{ rows: 4 }} />}
      {query.isError && (
        <p className="iv-schedule__empty" role="alert">
          {m.interview_load_failed()}{' '}
          <button type="button" className="iv-schedule__retry" onClick={() => query.refetch()}>{m.interview_retry()}</button>
        </p>
      )}
      {query.isSuccess && interviews.length === 0 && (
        <div className="iv-schedule__empty">
          <CalendarOutlined aria-hidden />
          <p>{when === 'past' ? m.interview_candidate_empty_past() : m.interview_candidate_empty()}</p>
          {when === 'upcoming' && <Link to="/tai-khoan/viec-lam-da-ung-tuyen">{m.interview_candidate_applied_link()}</Link>}
        </div>
      )}
      {interviews.length > 0 && (
        <ol className="iv-schedule__list">
          {interviews.map((interview) => (
            <InterviewItem key={interview.public_id} interview={interview} focused={interview.public_id === focusId} />
          ))}
        </ol>
      )}
    </section>
  )
}
