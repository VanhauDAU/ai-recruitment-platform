import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getRecruiterApplicationCvProfile } from '@/entities/application/application'
import { ExtractedProfile } from '@/entities/application/job-fit'
import { m } from '@/shared/config/i18n'
import { SkeletonText } from '@/shared/ui/core'

const POLL_MS = 5000
const MESSAGES = {
  pending: () => m.employer_workspace_app_profile_pending(),
  not_consented: () => m.employer_workspace_app_profile_not_consented(),
  failed: () => m.employer_workspace_app_profile_failed(),
}
const NOTE = 'm-0 mb-3.5 rounded-lg bg-subtle px-3 py-2 text-xs leading-relaxed text-fg-subtle'

/** Hồ sơ trích xuất từ bản CV đã nộp, đặt cạnh CV gốc để đối chiếu. */
export default function ApplicationExtractedProfile({ publicId }) {
  const profileQuery = useQuery({
    queryKey: applicationKeys.recruiterCvProfile(publicId),
    queryFn: () => getRecruiterApplicationCvProfile(publicId),
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? POLL_MS : false),
  })
  const data = profileQuery.data
  return (
    <div className="mx-auto max-w-3xl">
      {profileQuery.isLoading && <SkeletonText lines={12} />}
      {profileQuery.isError && <p className={NOTE}>{m.employer_workspace_app_profile_load_failed()}</p>}
      {data?.status === 'ready' && (
        <>
          <p className={NOTE}>{m.employer_workspace_app_profile_hint()}</p>
          <ExtractedProfile profile={data.profile} />
        </>
      )}
      {data && data.status !== 'ready' && <p className={NOTE}>{MESSAGES[data.status]?.()}</p>}
    </div>
  )
}
