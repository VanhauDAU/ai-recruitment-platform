import { CircleCheckIcon, HeadsetIcon, ShieldCheckIcon, TrendingUpIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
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
import { EMPLOYER_PHONE_VERIFY_URL, EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, EmptyState, LinkButton, QueryState, SkeletonText } from '@/shared/ui/core'
import EmployerPhoneChallengeForm from './EmployerPhoneChallengeForm'

const ACTIVE_DISPATCH_STATES = new Set(['queued', 'dispatching', 'retry_pending'])
// Chờ admin duyệt qua Telegram có thể mất vài phút: hỏi thưa hơn SMS.
const REVIEW_PENDING_STATES = new Set(['queued', 'sent'])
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

function pollInterval(challenge) {
  if (!challenge) return false
  if (challenge.channel === 'admin_review') return REVIEW_PENDING_STATES.has(challenge.status) ? 10_000 : false
  return ACTIVE_DISPATCH_STATES.has(challenge.status) ? 1500 : false
}

function ContactSupport() {
  const { settings } = useSiteSettings()
  return (
    <Alert tone="warning" title={m.employer_account_phone_unavailable_title()}>
      {m.employer_account_phone_unavailable_desc({
        hotline: settingText(settings.hotline, DEFAULT_SITE_SETTINGS.hotline),
        supportEmail: settingText(settings.support_email, DEFAULT_SITE_SETTINGS.support_email),
      })}
    </Alert>
  )
}

/**
 * Xác thực số điện thoại NTD: nhận mã SMS, hoặc khi SMS tắt thì gửi yêu cầu để quản trị viên gọi
 * xác nhận và duyệt qua Telegram (ADR-0040). Đã xác thực thì cho đổi số hoặc xác thực lại.
 */
export default function EmployerPhoneVerification() {
  const { user, refreshSession } = useSession()
  const { siteName } = useSiteSettings()
  const { search } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fromVerify = hasVerificationFlowParam(search)
  const [challenge, setChallenge] = useState(null)
  const [flowMode, setFlowMode] = useState(null)
  const handledApproval = useRef(null)
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const challengeQuery = useQuery({
    queryKey: employerProfileKeys.phoneChallenge(challenge?.public_id),
    queryFn: () => getEmployerPhoneChallenge(challenge.public_id),
    enabled: Boolean(challenge?.public_id),
    refetchInterval: (query) => pollInterval(query.state.data || challenge),
  })
  const currentChallenge = challengeQuery.data || challenge

  const sendMutation = useMutation({
    mutationFn: (phone) => sendEmployerPhoneOtp(phone),
    onSuccess: (data) => {
      setChallenge(data)
      toast.success(data.channel === 'admin_review' ? m.employer_account_phone_review_sent_toast() : m.employer_account_phone_send_accepted())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_phone_send_failed())),
  })

  async function finishVerification() {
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
  }

  const verifyMutation = useMutation({
    mutationFn: (code) => verifyEmployerPhoneOtp(challenge.public_id, code),
    onSuccess: finishVerification,
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_phone_invalid_code())),
  })

  // Admin duyệt qua Telegram: trang đang mở thấy trạng thái "verified" qua lần hỏi định kỳ.
  const approvedId = currentChallenge?.channel === 'admin_review' && currentChallenge.status === 'verified'
    ? currentChallenge.public_id
    : null
  useEffect(() => {
    if (!approvedId || handledApproval.current === approvedId) return
    handledApproval.current = approvedId
    finishVerification()
  })

  const resetFlow = () => {
    setChallenge(null)
    setFlowMode(null)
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

          const mode = profile.phone_verification_mode || 'sms'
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
                    <Button onClick={() => { setFlowMode('reverify'); sendMutation.mutate(verifiedPhone) }}>{m.employer_account_phone_reverify()}</Button>
                  </div>
                )}
              />
            )
          }
          return (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-fg">{(TITLES[flowMode] || m.employer_account_phone_title)()}</h2>
                  <p className="mt-1 text-sm leading-6 text-fg-subtle">
                    {mode === 'admin_review' ? m.employer_account_phone_review_subtitle() : m.employer_account_phone_subtitle()}
                  </p>
                </div>
                {alreadyVerified && <Button onClick={resetFlow}>{m.employer_account_register_back()}</Button>}
              </div>
              {mode === 'unavailable' ? <ContactSupport /> : (
              <EmployerPhoneChallengeForm
                key={flowMode || 'verify'}
                mode={mode}
                flowMode={flowMode}
                initialPhone={flowMode === 'reverify' ? verifiedPhone : flowMode === 'phone_change' ? '' : profile.contact_phone || user?.phone || ''}
                challenge={currentChallenge}
                challengeError={challengeQuery.isError}
                canVerify={currentChallenge?.can_verify === true}
                sendPending={sendMutation.isPending}
                verifyPending={verifyMutation.isPending}
                onSend={(phone) => sendMutation.mutate(phone)}
                onVerify={(code) => verifyMutation.mutate(code)}
                onClearChallenge={() => setChallenge(null)}
              />
              )}
              <SecurityNotes />
            </>
          )
        }}
      </QueryState>
    </div>
  )
}
