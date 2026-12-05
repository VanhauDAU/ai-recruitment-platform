import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { applicationKeys, getApplicationReviews } from '@/entities/application/application'

export function useApplicationReviews(publicId) {
  return useQuery({
    queryKey: applicationKeys.reviews(publicId),
    queryFn: () => getApplicationReviews(publicId),
    enabled: Boolean(publicId),
  })
}

export function useRefreshReviews(publicId) {
  const queryClient = useQueryClient()
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: applicationKeys.reviews(publicId) })
    queryClient.invalidateQueries({ queryKey: applicationKeys.reviewLinks(publicId) })
  }, [queryClient, publicId])
}
