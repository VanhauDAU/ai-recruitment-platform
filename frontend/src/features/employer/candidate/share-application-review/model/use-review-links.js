import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  applicationKeys,
  createApplicationReviewLink,
  getApplicationReviewLinks,
  revokeApplicationReviewLink,
} from '@/entities/application/application'
import { interviewKeys } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { toast } from '@/shared/lib/toast'
import { m } from '@/shared/config/i18n'

export default function useReviewLinks(publicId, { enabled }) {
  const queryClient = useQueryClient()
  const queryKey = applicationKeys.reviewLinks(publicId)
  const linksQuery = useQuery({
    queryKey,
    queryFn: () => getApplicationReviewLinks(publicId),
    enabled: enabled && Boolean(publicId),
  })
  // Người chấm hiện ở chi tiết Sàng lọc và chi tiết từng vòng: làm mới cả hai.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey })
    queryClient.invalidateQueries({ queryKey: applicationKeys.reviews(publicId) })
    queryClient.invalidateQueries({ queryKey: interviewKeys.all })
  }
  const createMutation = useMutation({
    mutationFn: (payload) => createApplicationReviewLink(publicId, payload),
    onSuccess: refresh,
  })
  const revokeMutation = useMutation({
    mutationFn: (linkId) => revokeApplicationReviewLink(publicId, linkId),
    onSuccess: () => {
      refresh()
      toast.success(m.employer_workspace_share_revoked())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_share_revoke_error())),
  })
  return { linksQuery, createMutation, revokeMutation }
}
