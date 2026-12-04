import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getRecruiterApplicationSnapshot } from '@/entities/application/application'
import ApplicationCvPreview from './ApplicationCvPreview'

/**
 * CV gốc và hồ sơ trích xuất của một hồ sơ cho người phỏng vấn/người được mời chấm (chỉ
 * đọc: không tải, không mời, không đánh dấu đã xem). Server chỉ trả khi vòng còn hiệu lực.
 */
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
