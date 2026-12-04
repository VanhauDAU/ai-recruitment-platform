import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { getInterviewReviews, interviewKeys } from '@/entities/messaging/interview'

export function useRoundReviews(interviewId, { enabled = true } = {}) {
  return useQuery({
    queryKey: interviewKeys.reviews(interviewId),
    queryFn: () => getInterviewReviews(interviewId),
    enabled: Boolean(interviewId) && enabled,
  })
}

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
