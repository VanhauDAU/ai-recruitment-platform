import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getRecruiterApplicationSnapshot } from '@/entities/application/application'
import ApplicationCvPreview from './ApplicationCvPreview'

export default function InterviewCvPanel({ applicationId, candidateName }) {
  const query = useQuery({
    queryKey: applicationKeys.recruiterSnapshot(applicationId),
    queryFn: () => getRecruiterApplicationSnapshot(applicationId),
    enabled: Boolean(applicationId),
  })
  return (
    <ApplicationCvPreview
      readOnly
      candidateName={candidateName}
      snapshot={query.data}
      selectedPublicId={applicationId}
      loading={query.isPending}
      error={query.error}
      onRetry={() => query.refetch()}
    />
  )
}
