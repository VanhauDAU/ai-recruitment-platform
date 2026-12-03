import { useQuery } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'
import { adminJobKeys, getAdminJob } from '@/entities/job/admin-job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { QueryState, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminJobDetail, AdminJobHeaderMeta, AdminJobPublicLink } from '@/widgets/admin/job-management'

export default function JobModerationDetail() {
  const { publicId } = useParams()
  const origin = useLocation().state?.origin
  const query = useQuery({
    queryKey: adminJobKeys.detail(publicId),
    queryFn: ({ signal }) => getAdminJob(publicId, { signal }),
  })
  const job = query.data
  // Về đúng danh sách đã mở tin (giữ bộ lọc); chỉ nhận đường dẫn trong cổng quản trị.
  const back = origin?.pathname?.startsWith(adminPath(''))
    ? `${origin.pathname}${origin.search || ''}`
    : adminPath('/duyet-tin')

  return (
    <Page>
      <PageHeader
        back={back}
        backLabel={origin?.label || m.admin_job_detail_back()}
        title={job?.title ?? m.admin_job_detail_title()}
        meta={job && <AdminJobHeaderMeta job={job} />}
        actions={job && <AdminJobPublicLink job={job} />}
      />
      <QueryState
        query={query}
        errorTitle={`${m.admin_job_detail_load_error()} · ${getApiErrorMessage(query.error)}`}
        skeleton={<SkeletonText lines={12} />}
      >
        {(data) => <AdminJobDetail key={data.public_id} job={data} />}
      </QueryState>
    </Page>
  )
}
