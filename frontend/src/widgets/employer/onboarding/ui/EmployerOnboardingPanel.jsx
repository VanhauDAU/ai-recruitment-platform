import { ArrowRightIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { Navigate } from 'react-router'
import { completeEmployerRegistration, employerProfileKeys, getEmployerProfile } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { EmployerConsentFields, EmployerRegistrationFields } from '@/features/employer/account/complete-employer-registration'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_ACCOUNT_VERIFY_URL, EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { compactPhone } from '@/shared/lib/phone'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Badge, Button, QueryState, SkeletonText } from '@/shared/ui/core'

const CONSENT_DRAFT_KEY = 'employer_registration_consent'
const PROFILE_FIELDS = ['full_name', 'gender', 'contact_phone', 'work_location', 'terms_accepted', 'marketing_opt_in']

function readConsentDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(CONSENT_DRAFT_KEY)) || {}
  } catch {
    return {}
  }
}

/** Hoàn thiện hồ sơ NTD sau khi đăng ký bằng Google (thông tin người đăng ký + đồng ý điều khoản). */
export default function EmployerOnboardingPanel() {
  const { user, refreshSession } = useSession()
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile })
  const form = useAppForm({
    defaultValues: { full_name: '', gender: '', contact_phone: '', work_location: null, terms_accepted: false, marketing_opt_in: false },
  })

  useEffect(() => {
    const profile = profileQuery.data
    if (!profile) return
    const consent = readConsentDraft()
    form.reset({
      full_name: user?.full_name || '',
      contact_phone: profile.contact_phone || user?.phone || '',
      gender: profile.gender || '',
      work_location: profile.work_location?.id ?? null,
      terms_accepted: consent.terms_accepted === true,
      marketing_opt_in: consent.marketing_opt_in === true,
    })
  }, [form, profileQuery.data, user])

  const mutation = useMutation({
    mutationFn: completeEmployerRegistration,
    onSuccess: async (profile) => {
      sessionStorage.removeItem(CONSENT_DRAFT_KEY)
      // Phiên mới trước, hồ sơ sau: hồ sơ "đã hoàn tất" làm trang chuyển đi ngay, nếu phiên còn
      // cờ employer_onboarding_required thì guard đẩy về lại đây và màn hình chớp qua lại.
      await refreshSession()
      queryClient.setQueryData(employerProfileKeys.profile, profile)
      toast.success(m.employer_account_onboarding_saved(), toastSoundOptions('celebrate'))
    },
    onError: (requestError) => {
      if (!applyServerErrors(form, requestError, { fields: PROFILE_FIELDS }).length) {
        setError(getApiErrorMessage(requestError, m.employer_account_onboarding_save_failed()))
      }
    },
  })

  if (profileQuery.data?.onboarding?.registration_completed) {
    return <Navigate to={user?.email_verified ? EMPLOYER_VERIFY_URL : EMPLOYER_ACCOUNT_VERIFY_URL} replace />
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-7">
      <QueryState query={profileQuery} skeleton={<SkeletonText lines={8} />} errorTitle={m.employer_account_onboarding_load_failed()} isEmpty={() => false}>
        <div className="flex flex-col gap-5">
          <header className="flex flex-col items-start gap-2">
            <Badge tone="brand">{m.employer_account_onboarding_google_tag()}</Badge>
            <h1 className="text-2xl font-bold text-fg">{m.employer_account_onboarding_title()}</h1>
            <p className="text-sm leading-6 text-fg-subtle">{m.employer_account_onboarding_subtitle()}</p>
          </header>
          {error && <Alert tone="danger" title={error} onClose={() => setError('')} />}
          <FormProvider {...form}>
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={form.handleSubmit((values) => {
                setError('')
                mutation.mutate({ ...values, contact_phone: compactPhone(values.contact_phone), marketing_opt_in: Boolean(values.marketing_opt_in) })
              })}
            >
              <EmployerRegistrationFields />
              <EmployerConsentFields />
              <Button type="submit" variant="primary" size="lg" block loading={mutation.isPending} iconRight={<ArrowRightIcon aria-hidden />}>
                {m.employer_account_onboarding_submit()}
              </Button>
            </form>
          </FormProvider>
        </div>
      </QueryState>
    </section>
  )
}
