import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  employerProfileKeys,
  getEmployerCompanyCatalogs,
  getEmployerIndustries,
  getEmployerProfile,
  getMyCompanyJoinRequest,
  hasVerificationFlowParam,
  resolveEmployerVerificationState,
} from '@/entities/account/employer-profile'
import { employerDashboardKeys } from '@/entities/dashboard/employer-dashboard'
import { EMPLOYER_COMPANY_SETTINGS_URL, EMPLOYER_VERIFY_URL } from '@/shared/config/portals'

const EMPTY_CATALOGS = { business_types: [], company_sizes: [], markets: [], target_customers: [] }
const NO_INDUSTRIES = []
const COMPANY_STEP_ROUTE = `${EMPLOYER_COMPANY_SETTINGS_URL}?update=true`

/** Bước xác thực kế tiếp sau "liên kết công ty" (bỏ chính trang này). */
export function nextVerificationStep(profile) {
  return resolveEmployerVerificationState(profile).getNextStepAfter('company_linked', { excludeRoute: COMPANY_STEP_ROUTE })
}

/**
 * Dữ liệu của trang cài đặt công ty và việc làm mới sau mỗi thay đổi. Vừa liên kết xong
 * (chọn hoặc tạo công ty): đang trong luồng xác thực thì chuyển thẳng sang bước kế tiếp, không
 * thì bật `justLinked` để trang báo bước tiếp theo.
 */
export function useCompanySettings() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { search } = useLocation()
  const [, setSearchParams] = useSearchParams()
  const [justLinked, setJustLinked] = useState(false)
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const industriesQuery = useQuery({ queryKey: employerProfileKeys.industries, queryFn: getEmployerIndustries, staleTime: 10 * 60 * 1000 })
  const catalogsQuery = useQuery({ queryKey: employerProfileKeys.companyCatalogs, queryFn: getEmployerCompanyCatalogs, staleTime: 30 * 60 * 1000 })
  const linked = Boolean(profileQuery.data?.onboarding?.company_linked)
  const joinRequestQuery = useQuery({
    queryKey: employerProfileKeys.myCompanyJoinRequest,
    queryFn: getMyCompanyJoinRequest,
    enabled: profileQuery.isSuccess && !linked,
  })
  const queries = [profileQuery, industriesQuery, catalogsQuery]

  async function refresh({ fromCompletion = false } = {}) {
    const [profileResult] = await Promise.all([
      profileQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: employerDashboardKeys.all }),
      queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyDirectory }),
      queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyUpdateRequests }),
      queryClient.invalidateQueries({ queryKey: employerProfileKeys.myCompanyJoinRequest }),
    ])
    const nextProfile = profileResult?.data
    if (!fromCompletion || linked || !nextProfile?.onboarding?.company_linked) return
    if (hasVerificationFlowParam(search)) {
      const nextStep = nextVerificationStep(nextProfile)
      navigate(nextStep ? nextStep.flowTo : EMPLOYER_VERIFY_URL, { replace: true })
      return
    }
    // Link "bước công ty" mang `?update=true`: vừa liên kết thì ở chế độ xem, không mở form sửa.
    setSearchParams((params) => {
      params.delete('update')
      return params
    }, { replace: true })
    setJustLinked(true)
  }

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry: () => queries.forEach((query) => query.isError && query.refetch()),
    profile: profileQuery.data || {},
    catalogs: catalogsQuery.data || EMPTY_CATALOGS,
    industries: industriesQuery.data || NO_INDUSTRIES,
    linked,
    joinRequestQuery,
    justLinked,
    refresh,
  }
}
