import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { applicationKeys, getApplicationReviews } from '@/entities/application/application'

/** Mọi phiếu của hồ sơ, tổng hợp và mục Sàng lọc (`screening`). */
export function useApplicationReviews(publicId) {
  return useQuery({
    queryKey: applicationKeys.reviews(publicId),
    queryFn: () => getApplicationReviews(publicId),
    enabled: Boolean(publicId),
  })
}

/** Làm mới bảng phiếu, danh sách link và dòng hồ sơ (cột đánh giá) sau mỗi thao tác. */
export function useRefreshReviews(publicId) {
  const queryClient = useQueryClient()
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: applicationKeys.reviews(publicId) })
    queryClient.invalidateQueries({ queryKey: applicationKeys.reviewLinks(publicId) })
  }, [queryClient, publicId])
}
