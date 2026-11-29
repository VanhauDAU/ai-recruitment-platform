import { Alert, Button, Skeleton } from 'antd'
import { Navigate, useNavigate } from 'react-router'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { EmployerVerificationChecklist } from '@/features/employer/account/verify-employer-account'
import { publicAsset } from '@/shared/config/assets'
import { employerAppPath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'

const VERIFICATION_ILLUSTRATION_PATH = 'site/illustrations/employer-verification.webp'

function VerificationIllustration() {
  return (
    <aside className="relative flex items-center justify-center overflow-hidden bg-[linear-gradient(155deg,#088f64_0%,#017a5d_54%,#025a51_100%)]">
      <img
        src={publicAsset(VERIFICATION_ILLUSTRATION_PATH)}
        alt={m.employer_company_verify_illustration_alt()}
        width={974}
        height={794}
        loading="eager"
        decoding="async"
        className="block h-auto w-full object-contain xl:[mask-image:linear-gradient(to_bottom,transparent_0%,black_8%,black_92%,transparent_100%)]"
      />
    </aside>
  )
}

export default function EmployerVerificationPanel() {
  const navigate = useNavigate()
  const { user } = useSession()
  const {
    profile,
    profileQuery,
    isAccessError,
    isChecking,
    canAccessCandidateData,
  } = useEmployerReadiness()

  if (isChecking && !profile) {
    return <div className="rounded-2xl bg-white p-8"><Skeleton active paragraph={{ rows: 14 }} /></div>
  }
  if (isAccessError) {
    return (
      <Alert
        type="error"
        showIcon
        title={m.employer_company_verify_load_error()}
        action={<Button size="small" onClick={() => profileQuery.refetch()}>{m.employer_company_retry()}</Button>}
      />
    )
  }

  const resolvedProfile = profile || {}
  if (canAccessCandidateData) {
    return <Navigate to={employerAppPath('/tong-quan')} replace />
  }

  return (
    <div className="grid min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,.10)] xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
      <section className="min-w-0 p-5 sm:p-8 xl:p-10">
        <h1 className="text-2xl font-black text-slate-900">{m.employer_company_verify_greeting()} <span className="text-[var(--brand-primary)]">{user?.full_name || user?.email}</span></h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{m.employer_company_verify_intro()}</p>
        <div className="mt-8">
          <EmployerVerificationChecklist
            profile={resolvedProfile}
            onContinue={() => navigate(employerAppPath('/tong-quan'), { replace: true })}
          />
        </div>
      </section>
      <VerificationIllustration />
    </div>
  )
}
