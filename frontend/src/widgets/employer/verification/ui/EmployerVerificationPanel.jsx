import { Navigate, useNavigate } from 'react-router'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { EmployerVerificationChecklist } from '@/features/employer/account/verify-employer-account'
import { publicAsset } from '@/shared/config/assets'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'
import './employer-verification.css'

const ILLUSTRATION = 'site/illustrations/employer-verification-v2.webp'

/**
 * Trang xác thực tài khoản NTD: năm bước chuẩn bị hồ sơ; đủ điều kiện thì về bảng tin.
 * Từ 1024px chia đôi: ảnh minh họa nửa trái, danh sách bước nửa phải.
 */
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
    body = <EmployerVerificationChecklist profile={profile || {}} onContinue={() => navigate(employerAppPath('/tong-quan'), { replace: true })} />
  }

  return (
    <Page>
      <PageHeader
        title={<>{m.employer_company_verify_greeting()} <span className="text-brand-strong">{user?.full_name || user?.email}</span></>}
        description={m.employer_company_verify_intro()}
      />
      <Panel flush className="ev-panel">
        <div className="ev-split">
          <div className="ev-split__media">
            <img src={publicAsset(ILLUSTRATION)} alt={m.employer_company_verify_illustration_alt()} decoding="async" />
          </div>
          <div className="ev-split__content">{body}</div>
        </div>
      </Panel>
    </Page>
  )
}
