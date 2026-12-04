import { useQuery } from '@tanstack/react-query'
import { getInterviews, interviewKeys, isLiveInterview } from '@/entities/messaging/interview'

/** The recruiter may still invite this application to an interview (through Connect). */
export function canScheduleInterview(application, connectEnabled) {
  return connectEnabled
    && Boolean(application)
    && !['withdrawn', 'rejected', 'accepted'].includes(application.status)
    && !application.candidate_blocked
}

const pad = (number) => String(number).padStart(2, '0')

/**
 * Link "Xem trên lịch": the calendar on the interview's month with its day picked and
 * the interview highlighted — it opens nothing (`itv` would reopen this drawer).
 */
export function calendarLinkOf(interview) {
  const date = new Date(interview.starts_at)
  const month = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
  const params = new URLSearchParams({
    view: 'month',
    month,
    day: `${month}-${pad(date.getDate())}`,
    highlight: interview.public_id,
  })
  return `/lich-phong-van?${params}`
}

/**
 * Rounds of one application, oldest first, from its full interview history: superseded
 * proposals are set apart; several rounds may be live at once (waiting, confirmed or
 * asked to move) and `next` is the soonest of them.
 */
export function splitRounds(interviews = []) {
  const ordered = [...interviews].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  const rounds = ordered.filter((item) => item.status !== 'superseded')
  const replaced = ordered.filter((item) => item.status === 'superseded').reverse()
  const next = rounds.find(isLiveInterview) || null
  return { rounds, replaced, next }
}

/** Interview history of an application (shared by the drawer header and its tab). */
export function useApplicationInterviews(applicationId, { enabled = true } = {}) {
  const query = useQuery({
    queryKey: interviewKeys.ofApplication(applicationId),
    queryFn: () => getInterviews({ application: applicationId }),
    enabled: enabled && Boolean(applicationId),
  })
  // API trả mảng; dạng trang (`results`) cũng đọc được để drawer không sập vì dữ liệu lạ.
  const interviews = Array.isArray(query.data) ? query.data : query.data?.results || []
  return { query, ...splitRounds(interviews) }
}

/** Vòng có hàng ở tab Đánh giá: đã xong, đã có phiếu, hoặc đã mời người chấm (`invited`: Set mã vòng). */
export function isReviewStage(interview, invited = new Set()) {
  return interview.display_status === 'done' || interview.reviews?.count > 0 || invited.has(interview.public_id)
}
