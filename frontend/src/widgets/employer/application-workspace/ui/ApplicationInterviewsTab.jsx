import { CalendarIcon, HistoryIcon, MessageSquareIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { connectPath, connectTarget } from '@/entities/messaging/conversation'
import { hasRoundReviews, InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { useSiteSettings } from '@/entities/system/site-settings'
import { InterviewActions } from '@/features/employer/interview/manage-interview'
import { InviteReviewDialog } from '@/features/employer/candidate/share-application-review'
import { RoundReviewActions, RoundReviewsSummary } from '@/features/employer/interview/review-interview'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, EmptyState, LinkButton, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { calendarLinkOf, canScheduleInterview, useApplicationInterviews } from '../model/interview-rounds'
import './application-workspace.css'

/**
 * Các vòng phỏng vấn của hồ sơ, mới nhất trên cùng, rộng hết khung: mỗi vòng một hàng —
 * thẻ buổi hẹn (nút thao tác xếp dọc bên phải thẻ) và thẻ đánh giá của vòng bên phải;
 * khung hẹp thì xếp dưới, nút về một hàng dưới thẻ.
 * "Thêm vòng" luôn tạo vòng mới, "Đổi giờ" chỉ thay đúng vòng đó; lịch đã bị thay gom vào
 * "Lịch đã thay đổi". `?review=<itv>` (từ thông báo mời đánh giá) mở phiếu một lần.
 */
export default function ApplicationInterviewsTab({ application, candidateName, onSchedule }) {
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  // Đang ở trang lịch (Sheet mở từ đó) thì không cần lối "Xem trên lịch".
  const onCalendar = useLocation().pathname === employerAppPath('/lich-phong-van')
  const [showReplaced, setShowReplaced] = useState(false)
  const { query, rounds, replaced, next } = useApplicationInterviews(application.public_id)
  const [searchParams, setSearchParams] = useSearchParams()
  const reviewId = searchParams.get('review')
  // Phiếu đã mở theo `review` thì bỏ tham số để đóng/mở lại tab không bật lại hộp thoại.
  useEffect(() => {
    if (!reviewId || !query.isSuccess) return
    setSearchParams((params) => {
      const nextParams = new URLSearchParams(params)
      nextParams.delete('review')
      return nextParams
    }, { replace: true })
  }, [reviewId, query.isSuccess, setSearchParams])
  const canSchedule = canScheduleInterview(application, connectEnabled) && Boolean(onSchedule)
  const conversationId = rounds[0]?.conversation_public_id || replaced[0]?.conversation_public_id

  const open = (mode, previous = null) => onSchedule(application, { mode, previous, roundNumber: rounds.length + 1 })

  return (
    <Panel
      title={m.employer_workspace_app_tab_interviews()}
      actions={(
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          {conversationId && (
            <LinkButton size="sm" variant="ghost" icon={<MessageSquareIcon aria-hidden />} to={connectPath('employer', conversationId)} target={connectTarget('employer')}>
              {m.interview_open_chat()}
            </LinkButton>
          )}
          {next && !onCalendar && (
            <LinkButton size="sm" variant="ghost" icon={<CalendarIcon aria-hidden />} to={employerAppPath(calendarLinkOf(next))}>
              {m.interview_view_on_calendar()}
            </LinkButton>
          )}
          {canSchedule && (
            <Button variant="primary" size="sm" icon={<CalendarIcon aria-hidden />} onClick={() => open('create')}>
              {rounds.length ? m.interview_add_round() : m.interview_schedule()}
            </Button>
          )}
        </span>
      )}
      bodyClassName="flex flex-col gap-4"
    >
      {query.isLoading && <SkeletonText lines={3} />}
      {query.isError && (
        <Alert tone="danger" title={m.interview_load_failed()} action={<Button size="sm" onClick={() => query.refetch()}>{m.interview_retry()}</Button>} />
      )}
      {query.isSuccess && rounds.length === 0 && <EmptyState compact icon={<CalendarIcon />} title={m.interview_empty()} />}
      {rounds.length > 0 && (
        <ol className="iv-rounds">
          {[...rounds].reverse().map((interview, index) => {
            const roundLabel = interviewRoundLabel(interview, rounds.length - index)
            const reviewed = hasRoundReviews(interview)
            const live = isLiveInterview(interview)
            return (
              // Mỗi vòng một hàng: thẻ buổi hẹn (nút xếp dọc bên phải thẻ), đánh giá của vòng bên phải.
              <li key={interview.public_id} className="iv-round" data-side={reviewed || live || undefined}>
                <InterviewStub
                  interview={interview}
                  title={roundLabel}
                  current={live}
                  className="iv-stub--side"
                  actions={(
                    <InterviewActions
                      interview={interview}
                      candidateName={candidateName}
                      conversationId={interview.conversation_public_id || ''}
                      onReschedule={(item) => open('reschedule', item)}
                      onEdit={(item) => open('edit', item)}
                    >
                      <RoundReviewActions
                        interview={interview}
                        roundLabel={roundLabel}
                        candidateName={candidateName}
                        autoReview={reviewId === interview.public_id}
                        renderInvite={(onClose, onSent) => (
                          <InviteReviewDialog
                            publicId={application.public_id}
                            candidateName={candidateName}
                            jobTitle={interview.job?.title || application.job_title || ''}
                            defaultRound={interview.public_id}
                            onSent={onSent}
                            onClose={onClose}
                          />
                        )}
                      />
                    </InterviewActions>
                  )}
                />
                {reviewed
                  ? <div className="rs-stages"><RoundReviewsSummary interview={interview} roundLabel={roundLabel} /></div>
                  : live && <p className="iv-round__wait">{m.review_round_wait()}</p>}
              </li>
            )
          })}
        </ol>
      )}
      {replaced.length > 0 && (
        <div>
          <Button variant="ghost" size="sm" icon={<HistoryIcon aria-hidden />} aria-expanded={showReplaced} onClick={() => setShowReplaced((value) => !value)}>
            {m.interview_replaced({ count: replaced.length })}
          </Button>
          {showReplaced && (
            <ol className="iv-rounds mt-2.5 opacity-85">
              {replaced.map((interview) => (
                <li key={interview.public_id} className="iv-round"><InterviewStub interview={interview} showNotes={false} /></li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Panel>
  )
}
