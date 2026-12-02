import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { changeEmployerCompanyUpdateRequestLifecycle, employerProfileKeys, getEmployerCompanyUpdateRequests } from '@/entities/account/employer-profile'
import { OPEN_UPDATE_REQUEST_STATUSES } from '@/entities/company/employer-company-page'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { documentsNeedingAction } from './company-documents'

/**
 * Yêu cầu cập nhật công ty của chính tôi: bản mới nhất, bản còn mở, bản sửa tiếp được (mọi bản
 * mở trừ khi đang thẩm định) và giấy tờ bị trả lại. Ghi bị khoá khi danh sách chưa đồng bộ
 * (đang tải, lỗi) để không ghi đè yêu cầu đang có.
 */
export function useMyUpdateRequest({ enabled, onChanged }) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: employerProfileKeys.companyUpdateRequestList('mine'),
    queryFn: () => getEmployerCompanyUpdateRequests({ scope: 'mine' }),
    enabled,
  })
  const requests = query.data || []
  const active = requests.find((item) => OPEN_UPDATE_REQUEST_STATUSES.has(item.status)) || null
  const inReview = active?.status === 'in_review'
  const editable = active && !inReview ? active : null
  const withdraw = useMutation({
    mutationFn: () => changeEmployerCompanyUpdateRequestLifecycle(active.public_id, 'withdraw', { lock_version: active.lock_version }),
    onSuccess: async () => {
      message.success(m.employer_company_request_withdrawn())
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyUpdateRequestList('mine'), exact: true }),
        onChanged?.(),
      ])
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_company_update_withdraw_failed())),
  })

  return {
    query,
    latest: requests[0] || null,
    active,
    inReview,
    editable,
    documents: documentsNeedingAction(editable),
    canWithdraw: Boolean(active?.allowed_actions?.includes('withdraw')),
    withdraw,
    writeLocked: query.isError || !query.isSuccess || query.isFetching || withdraw.isPending,
  }
}
