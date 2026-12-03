import { useMutation, useQueryClient } from '@tanstack/react-query'
import { employerProfileKeys } from '@/entities/account/employer-profile'
import { employerDashboardKeys } from '@/entities/dashboard/employer-dashboard'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { COMPANY_FORM_FIELDS } from './company-form'
import { saveCompany } from './save-company'

/** Lưu form công ty (tạo mới hoặc gửi yêu cầu cập nhật); lỗi theo trường gắn vào ô của form. */
export function useSaveCompany({ form, company, pendingRequest, uploads, onCompleted }) {
  const queryClient = useQueryClient()
  const isEdit = Boolean(company)
  return useMutation({
    mutationFn: ({ values, proof }) => saveCompany({ values, company, pendingRequest, uploads, proof }),
    onSuccess: async () => {
      uploads.setUploadState(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.company }),
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.profile }),
        queryClient.invalidateQueries({ queryKey: employerDashboardKeys.all }),
      ])
      toast.success(isEdit ? m.employer_company_form_update_sent() : m.employer_company_form_created())
      await onCompleted?.()
    },
    onError: (error) => {
      if (applyServerErrors(form, error, { fields: COMPANY_FORM_FIELDS }).length) return
      toast.error(getApiErrorMessage(error, isEdit ? m.employer_company_form_update_failed() : m.employer_company_form_create_failed()))
    },
  })
}
