import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCwIcon } from 'lucide-react'
import { candidatePreferenceKeys, getCandidateJobPreferences } from '@/entities/job/candidate-preferences'
import { candidateProfileKeys, getCandidateProfile, updateCandidateProfile } from '@/entities/account/candidate-profile'
import { jobKeys } from '@/entities/job/job'
import { JobPreferencesForm } from '@/features/main/job/configure-job-preferences'
import { useSession } from '@/entities/account/session'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import PageLoading from '@/shared/ui/PageLoading'
import { Alert, Button } from '@/shared/ui/core'

export default function JobPreferenceSettings() {
  const { setCurrentUser, user } = useSession()
  const queryClient = useQueryClient()
  // Mỗi lần mở trang đọc lại dữ liệu mới (gcTime 0) như trước; lưu xong ghi thẳng vào cache.
  const preferenceQuery = useQuery({
    queryKey: candidatePreferenceKeys.jobPreferences,
    queryFn: getCandidateJobPreferences,
    gcTime: 0,
  })
  const profileQuery = useQuery({ queryKey: candidateProfileKeys.me, queryFn: getCandidateProfile, gcTime: 0 })
  const queries = [preferenceQuery, profileQuery]
  // Thử lại sau lỗi cũng hiện màn tải như lần đầu.
  const loading = queries.some((query) => query.isPending || (query.isError && query.isFetching))
  const failed = queries.find((query) => query.isError)
  const loadError = failed
    ? getApiErrorMessage(failed.error, 'Không thể tải cài đặt gợi ý việc làm. Vui lòng thử lại.')
    : ''
  const preference = preferenceQuery.data
  const profile = profileQuery.data

  if (loading) return <PageLoading />
  if (loadError) {
    return (
      <Alert
        tone="error"
        title="Chưa tải được cài đặt gợi ý việc làm"
        description={loadError}
        action={(
          <Button
            aria-label="Thử lại"
            icon={<RotateCwIcon />}
            onClick={() => queries.forEach((query) => query.isError && query.refetch())}
          >
            Thử lại
          </Button>
        )}
      />
    )
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="w-full overflow-hidden">
        <picture>
          <source srcSet="/images/candidate/job-preference-banner.webp" type="image/webp" />
          <img
            src="/images/candidate/job-preference-banner.png"
            alt="Cập nhật thông tin gợi ý việc làm"
            width={1024}
            height={341}
            className="h-auto w-full object-cover"
          />
        </picture>
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h1 className="text-base font-bold text-slate-800">Bạn vui lòng hoàn thiện các thông tin dưới đây</h1>
            <p className="mt-0.5 text-xs text-red-500">(*) Các thông tin bắt buộc</p>
          </div>
        </div>
        <div className="mt-4 max-w-3xl">
          <JobPreferencesForm
            preference={preference}
            profile={profile}
            variant="settings"
            submitLabel="Cập nhật"
            renderFooter={({ saving, catalogLoading }) => (
              <div className="mt-4 flex justify-center border-t border-slate-100 pt-4">
                <Button variant="primary" type="submit" loading={saving} disabled={catalogLoading} className="!h-9 !min-w-32 !rounded-lg !font-semibold !bg-[var(--brand-primary)] hover:!bg-[var(--brand-primary-hover)] !border-[var(--brand-primary)]">Cập nhật</Button>
              </div>
            )}
            onProfileSaved={async (values) => {
              const savedProfile = await updateCandidateProfile(values)
              queryClient.setQueryData(candidateProfileKeys.me, savedProfile)
              return savedProfile
            }}
            onSaved={(saved) => {
              queryClient.setQueryData(candidatePreferenceKeys.jobPreferences, saved)
              setCurrentUser({ ...user, job_preferences_configured: saved.job_preferences_configured })
              queryClient.removeQueries({ queryKey: jobKeys.candidateRecommendationsRoot })
              queryClient.removeQueries({ queryKey: jobKeys.inlineRecommendationsRoot })
            }}
          />
        </div>
      </div>
    </section>
  )
}
