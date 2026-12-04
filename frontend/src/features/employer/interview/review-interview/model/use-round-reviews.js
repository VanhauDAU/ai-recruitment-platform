import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { getInterviewReviews, interviewKeys } from '@/entities/messaging/interview'

/** Phiếu, người chấm và link của một vòng (`enabled` để chỉ tải khi cần). */
export function useRoundReviews(interviewId, { enabled = true } = {}) {
  return useQuery({
    queryKey: interviewKeys.reviews(interviewId),
    queryFn: () => getInterviewReviews(interviewId),
    enabled: Boolean(interviewId) && enabled,
  })
}

/** Làm mới vòng (thẻ, lịch, bảng phiếu) và tab Nhận xét của hồ sơ sau mỗi thao tác. */
export function useRefreshRound(interview) {
  const queryClient = useQueryClient()
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: interviewKeys.all })
    if (interview.application_public_id) {
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviews(interview.application_public_id) })
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviewLinks(interview.application_public_id) })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
    }
  }, [queryClient, interview.application_public_id])
}
