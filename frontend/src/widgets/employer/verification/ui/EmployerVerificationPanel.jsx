import { Navigate, useNavigate } from 'react-router'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { EmployerVerificationChecklist } from '@/features/employer/account/verify-employer-account'
import { publicAsset } from '@/shared/config/assets'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'

const ILLUSTRATION = 'site/illustrations/employer-verification.webp'

/** Trang xác thực tài khoản NTD: năm bước chuẩn bị hồ sơ; đủ điều kiện thì về bảng tin. */
export default function EmployerVerificationPanel() {
  const navigate = useNavigate()
  const { user } = useSession()
  const { profile, profileQuery, isAccessError, isChecking, canAccessCandidateData } = useEmployerReadiness()

  if (canAccessCandidateData) return <Navigate to={employerAppPath('/tong-quan')} replace />

  let body
  if (isChecking && !profile) body = <SkeletonText lines={12} />
  else if (isAccessError) {
    body = (
      <Alert
        tone="danger"
        title={m.employer_company_verify_load_error()}
        action={<Button size="sm" onClick={() => profileQuery.refetch()}>{m.employer_company_retry()}</Button>}
      />
    )
  } else {
    body = (
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <EmployerVerificationChecklist profile={profile || {}} onContinue={() => navigate(employerAppPath('/tong-quan'), { replace: true })} />
        <img
          src={publicAsset(ILLUSTRATION)}
          alt={m.employer_company_verify_illustration_alt()}
          width={974}
          height={794}
          decoding="async"
          className="hidden h-auto w-full rounded-lg bg-brand-soft object-contain lg:block"
        />
      </div>
    )
  }

  return (
    <Page>
      <PageHeader
        title={<>{m.employer_company_verify_greeting()} <span className="text-brand-strong">{user?.full_name || user?.email}</span></>}
        description={m.employer_company_verify_intro()}
      />
      <Panel>{body}</Panel>
    </Page>
  )
}
