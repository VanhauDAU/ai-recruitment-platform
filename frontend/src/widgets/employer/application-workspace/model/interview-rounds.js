import { useQuery } from '@tanstack/react-query'
import { getInterviews, hasRoundReviews, interviewKeys, isLiveInterview } from '@/entities/messaging/interview'

export function canScheduleInterview(application, connectEnabled) {
  return connectEnabled
    && Boolean(application)
    && !['withdrawn', 'rejected', 'accepted'].includes(application.status)
    && !application.candidate_blocked
}

const pad = (number) => String(number).padStart(2, '0')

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

export function splitRounds(interviews = []) {
  const ordered = [...interviews].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  const rounds = ordered.filter((item) => item.status !== 'superseded')
  const replaced = ordered.filter((item) => item.status === 'superseded').reverse()
  const next = rounds.find(isLiveInterview) || null
  return { rounds, replaced, next }
}

const startsAt = (interview) => new Date(interview.starts_at).getTime()

/** Vòng còn hiệu lực lên trước (gần nhất trước), rồi vòng đã qua/hủy (mới nhất trước); số vòng theo thời gian. */
export function roundsForDisplay(rounds = []) {
  const numbered = rounds.map((interview, index) => ({ interview, number: index + 1 }))
  const live = numbered.filter(({ interview }) => isLiveInterview(interview))
  const past = numbered.filter(({ interview }) => !isLiveInterview(interview))
  live.sort((a, b) => startsAt(a.interview) - startsAt(b.interview))
  past.sort((a, b) => startsAt(b.interview) - startsAt(a.interview))
  return [...live, ...past]
}

export function useApplicationInterviews(applicationId, { enabled = true } = {}) {
  const query = useQuery({
    queryKey: interviewKeys.ofApplication(applicationId),
    queryFn: () => getInterviews({ application: applicationId }),
    enabled: enabled && Boolean(applicationId),
  })
  const interviews = Array.isArray(query.data) ? query.data : query.data?.results || []
  return { query, ...splitRounds(interviews) }
}

export function isReviewStage(interview, invited = new Set()) {
  return hasRoundReviews(interview) || invited.has(interview.public_id)
}
