import { CircleCheckIcon, HeadsetIcon, ShieldCheckIcon, TrendingUpIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  employerProfileKeys,
  getEmployerPhoneChallenge,
  getEmployerProfile,
  hasVerificationFlowParam,
  resolveEmployerVerificationState,
  sendEmployerPhoneOtp,
  verifyEmployerPhoneOtp,
} from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { employerDashboardKeys } from '@/entities/dashboard/employer-dashboard'
import { DEFAULT_SITE_SETTINGS, settingText, useSiteSettings } from '@/entities/system/site-settings'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_PASSWORD_SETTINGS_URL, EMPLOYER_PHONE_VERIFY_URL, EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, EmptyState, LinkButton, QueryState, SkeletonText, TextLink } from '@/shared/ui/core'
import { getPasswordSetupFromPhoneUrl } from '../model/phone-verification-navigation'
import EmployerPhoneChallengeForm from './EmployerPhoneChallengeForm'

const ACTIVE_DISPATCH_STATES = new Set(['queued', 'dispatching', 'retry_pending'])
const BENEFITS = [
  { icon: ShieldCheckIcon, text: m.employer_account_phone_benefit_security },
  { icon: TrendingUpIcon, text: m.employer_account_phone_benefit_trust },
  { icon: HeadsetIcon, text: m.employer_account_phone_benefit_support },
]
const TITLES = {
  phone_change: m.employer_account_phone_title_change,
  reverify: m.employer_account_phone_title_reverify,
}

function Banner() {
  // Ảnh rộng 1870×841: chặn chiều cao để form nằm trong màn hình đầu; nền hai nửa trùng màu mép ảnh.
  return (
    <div className="overflow-hidden rounded-lg bg-[linear-gradient(90deg,#f9f9f9_50%,#edeef0_50%)]">
      <picture>
        <source srcSet="/images/employer/phone-verify-banner.webp" type="image/webp" />
        <img
          src="/images/employer/phone-verify-banner.png"
          alt={m.employer_account_phone_banner_alt()}
          width={1870}
          height={841}
          className="block h-auto max-h-40 w-full object-contain sm:max-h-52"
          loading="lazy"
        />
      </picture>
    </div>
  )
}

function SecurityNotes() {
  return (
    <div className="grid gap-6 border-t border-line pt-6 md:grid-cols-2">
      <div>
        <h3 className="text-sm font-semibold text-fg">{m.employer_account_phone_security_notes()}</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-fg-subtle">
          <li>{m.employer_account_phone_note_1()}</li>
          <li>{m.employer_account_phone_note_2()}</li>
          <li>{m.employer_account_phone_note_3()}</li>
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-fg">{m.employer_account_phone_benefits_title()}</h3>
        <ul className="mt-3 flex flex-col gap-3">
          {BENEFITS.map(({ icon: Icon, text }) => (
            <li key={text()} className="flex gap-3 text-sm leading-6 text-fg-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"><Icon aria-hidden /></span>
              {text()}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * Xác thực số điện thoại NTD bằng OTP SMS (hỏi lại mật khẩu trước khi gửi). Đã xác thực thì
 * cho đổi số hoặc xác thực lại; tài khoản Google chưa có mật khẩu được dẫn tới đặt mật khẩu.
 */
export default function EmployerPhoneVerification() {
  const { user, refreshSession } = useSession()
  const { settings, siteName } = useSiteSettings()
  const { search } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fromVerify = hasVerificationFlowParam(search)
  const [challenge, setChallenge] = useState(null)
  const [flowMode, setFlowMode] = useState(null)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const challengeQuery = useQuery({
    queryKey: employerProfileKeys.phoneChallenge(challenge?.public_id),
    queryFn: () => getEmployerPhoneChallenge(challenge.public_id),
    enabled: Boolean(challenge?.public_id),
    refetchInterval: (query) => (ACTIVE_DISPATCH_STATES.has(query.state.data?.status || challenge?.status) ? 1500 : false),
  })
  const currentChallenge = challengeQuery.data || challenge

  const sendMutation = useMutation({
    mutationFn: ({ phone, password }) => sendEmployerPhoneOtp(phone, password),
    onSuccess: (data) => {
      setChallenge(data)
      setPasswordOpen(false)
      toast.success(m.employer_account_phone_send_accepted())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_phone_send_failed())),
  })
  const verifyMutation = useMutation({
    mutationFn: (code) => verifyEmployerPhoneOtp(challenge.public_id, code),
    onSuccess: async () => {
      const mode = flowMode
      if (mode === 'phone_change') toast.success(m.employer_account_phone_new_verified())
      else toast.success(m.employer_account_phone_verified_toast(), toastSoundOptions('celebrate'))
      // Tải trạng thái mới trước khi đặt lại luồng, tránh chớp lại form trống.
      const [profileResult] = await Promise.all([
        profileQuery.refetch(),
        refreshSession(),
        queryClient.invalidateQueries({ queryKey: employerDashboardKeys.all }),
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.profile }),
      ])
      setChallenge(null)
      setFlowMode(null)
      if (fromVerify && !mode) {
        const next = resolveEmployerVerificationState(profileResult?.data || profileQuery.data || {}, { siteName })
          .getNextStepAfter('phone_verified', { excludeRoute: EMPLOYER_PHONE_VERIFY_URL })
        navigate(next ? next.flowTo : EMPLOYER_VERIFY_URL, { replace: true })
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_phone_invalid_code())),
  })

  const resetFlow = () => {
    setChallenge(null)
    setFlowMode(null)
    setPasswordOpen(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <Banner />
      <QueryState query={profileQuery} skeleton={<SkeletonText lines={8} />} errorTitle={m.employer_account_phone_load_failed()} isEmpty={() => false}>
        {(profile = {}) => {
          const verifiedPhone = profile.verified_phone || profile.contact_phone || ''
          const alreadyVerified = Boolean(profile.onboarding?.phone_verified)
          const nextStep = resolveEmployerVerificationState(profile, { siteName })
            .getNextStepAfter('phone_verified', { excludeRoute: EMPLOYER_PHONE_VERIFY_URL })

          if (alreadyVerified && !flowMode) {
            return (
              <EmptyState
                icon={<CircleCheckIcon className="text-success" />}
                title={m.employer_account_phone_verified_title()}
                description={verifiedPhone}
                action={(
                  <div className="flex flex-col flex-wrap justify-center gap-2 sm:flex-row">
                    {nextStep && (
                      <LinkButton to={fromVerify ? nextStep.flowTo : nextStep.to} variant="primary">
                        {m.employer_account_flow_next_step({ title: nextStep.shortTitle })}
                      </LinkButton>
                    )}
                    <LinkButton to={EMPLOYER_VERIFY_URL} variant={nextStep ? 'secondary' : 'primary'}>
                      {nextStep ? m.employer_account_flow_back_to_checklist() : m.employer_account_phone_continue_verification()}
                    </LinkButton>
                    <Button onClick={() => setFlowMode('phone_change')}>{m.employer_account_phone_change()}</Button>
                    <Button onClick={() => { setFlowMode('reverify'); setPasswordOpen(true) }}>{m.employer_account_phone_reverify()}</Button>
                  </div>
                )}
              />
            )
          }
          if (!user?.has_usable_password) {
            const passwordUrl = getPasswordSetupFromPhoneUrl(
              EMPLOYER_PASSWORD_SETTINGS_URL,
              fromVerify ? `${EMPLOYER_PHONE_VERIFY_URL}?from=verify` : EMPLOYER_PHONE_VERIFY_URL,
            )
            return (
              <Alert tone="warning" title={m.account_password_no_password_title()}>
                {m.employer_account_phone_no_password_before()}{' '}
                <TextLink to={passwordUrl} className="font-semibold">{m.employer_account_phone_no_password_link()}</TextLink>{' '}
                {m.employer_account_phone_no_password_after({
                  hotline: settingText(settings.hotline, DEFAULT_SITE_SETTINGS.hotline),
                  supportEmail: settingText(settings.support_email, DEFAULT_SITE_SETTINGS.support_email),
                })}
              </Alert>
            )
          }
          return (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-fg">{(TITLES[flowMode] || m.employer_account_phone_title)()}</h2>
                  <p className="mt-1 text-sm leading-6 text-fg-subtle">{m.employer_account_phone_subtitle()}</p>
                </div>
                {alreadyVerified && <Button onClick={resetFlow}>{m.employer_account_register_back()}</Button>}
              </div>
              <EmployerPhoneChallengeForm
                key={flowMode || 'verify'}
                flowMode={flowMode}
                initialPhone={flowMode === 'reverify' ? verifiedPhone : flowMode === 'phone_change' ? '' : profile.contact_phone || user?.phone || ''}
                challenge={currentChallenge}
                challengeError={challengeQuery.isError}
                canVerify={currentChallenge?.can_verify === true}
                passwordOpen={passwordOpen}
                sendPending={sendMutation.isPending}
                verifyPending={verifyMutation.isPending}
                onOpenPassword={() => setPasswordOpen(true)}
                onClosePassword={() => setPasswordOpen(false)}
                onSend={(values) => sendMutation.mutate(values)}
                onVerify={(code) => verifyMutation.mutate(code)}
                onClearChallenge={() => setChallenge(null)}
              />
              <SecurityNotes />
            </>
          )
        }}
      </QueryState>
    </div>
  )
}
