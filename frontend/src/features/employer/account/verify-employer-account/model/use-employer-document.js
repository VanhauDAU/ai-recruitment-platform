import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import {
  employerProfileKeys,
  getEmployerCompanyDocumentContent,
  getEmployerCompanyDocuments,
  getEmployerProfile,
  hasVerificationFlowParam,
  resolveEmployerVerificationState,
} from '@/entities/account/employer-profile'
import { employerDashboardKeys } from '@/entities/dashboard/employer-dashboard'
import { useSiteSettings } from '@/entities/system/site-settings'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { toast } from '@/shared/lib/toast'

const OFFICE_EXTENSION_BY_TYPE = {
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
}

const browserCanPreview = (type) => type === 'application/pdf' || type.startsWith('image/') || type.startsWith('text/')

function downloadName(document, type) {
  const name = document?.file_name || m.employer_account_dpa_document_name()
  return /\.[a-z0-9]+$/i.test(name) ? name : `${name}${OFFICE_EXTENSION_BY_TYPE[type] || ''}`
}

/**
 * Trang nộp giấy tờ xác thực (giấy phép kinh doanh, văn bản DLCN): hồ sơ NTD và giấy tờ của
 * mình, mở tệp riêng tư ở tab mới (tệp trình duyệt không xem được thì tải về), làm mới sau
 * khi nộp và đi tiếp bước kế khi đến từ trang xác thực (`?from=verify`).
 */
export function useEmployerDocument({ stepKey, route }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { search } = useLocation()
  const { siteName } = useSiteSettings()
  const fromVerify = hasVerificationFlowParam(search)
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const documentsQuery = useQuery({
    queryKey: employerProfileKeys.companyDocumentList('mine'),
    queryFn: () => getEmployerCompanyDocuments({ scope: 'mine' }),
  })
  const preview = useMutation({
    mutationFn: async ({ document, previewWindow }) => ({
      document,
      previewWindow,
      content: await getEmployerCompanyDocumentContent(document),
    }),
    onSuccess: ({ content, document, previewWindow }) => {
      const url = URL.createObjectURL(content)
      if (browserCanPreview(content.type || 'application/pdf')) {
        previewWindow.location.replace(url)
      } else {
        previewWindow.close()
        const link = window.document.createElement('a')
        link.href = url
        link.download = downloadName(document, content.type)
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    },
    onError: (error, { previewWindow }) => {
      previewWindow.close()
      toast.error(getApiErrorMessage(error, m.employer_account_docs_open_failed()))
    },
  })

  function openDocument(document) {
    const previewWindow = window.open('', '_blank')
    if (!previewWindow) {
      toast.error(m.employer_account_docs_popup_blocked())
      return
    }
    previewWindow.opener = null
    preview.mutate({ document, previewWindow })
  }

  // `documents: false` khi cache giấy tờ vừa được cập nhật từ kết quả tải lên.
  async function refresh({ documents = true } = {}) {
    const [profileResult, documentsResult] = await Promise.all([
      profileQuery.refetch(),
      documents ? documentsQuery.refetch() : null,
      queryClient.invalidateQueries({ queryKey: employerDashboardKeys.all }),
    ])
    return {
      profile: profileResult?.data || profileQuery.data || {},
      documents: Array.isArray(documentsResult?.data) ? documentsResult.data : [],
    }
  }

  const nextStep = (profile = profileQuery.data, key = stepKey) => resolveEmployerVerificationState(profile || {}, { siteName })
    .getNextStepAfter(key, { excludeRoute: route })

  /** Đang trong luồng xác thực thì đi tới bước còn thiếu kế tiếp; trả về đã điều hướng hay chưa. */
  function continueFlow(profile, key = stepKey) {
    if (!fromVerify) return false
    const next = nextStep(profile, key)
    navigate(next ? next.flowTo : EMPLOYER_VERIFY_URL, { replace: true })
    return true
  }

  return {
    profileQuery,
    documentsQuery,
    profile: profileQuery.data || {},
    documents: Array.isArray(documentsQuery.data) ? documentsQuery.data : [],
    siteName,
    fromVerify,
    openDocument,
    openingDocument: preview.isPending,
    refresh,
    nextStep,
    continueFlow,
  }
}
