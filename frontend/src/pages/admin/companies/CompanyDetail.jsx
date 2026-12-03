import { useQuery } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'
import { adminCompanyKeys, getAdminCompany } from '@/entities/company/admin-company'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { Avatar, Badge, QueryState, SkeletonBlock } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCompanyDetail } from '@/widgets/admin/company-directory'

export default function CompanyDetail() {
  const { publicId } = useParams()
  const origin = useLocation().state?.origin
  // Chỉ quay về trang quản trị mà danh sách đã ghi lại (giữ bộ lọc); còn lại về danh bạ công ty.
  const safeOrigin = origin?.pathname?.startsWith(adminPath('/')) ? origin : null
  const query = useQuery({
    queryKey: adminCompanyKeys.detail(publicId),
    queryFn: ({ signal }) => getAdminCompany(publicId, { signal }),
  })
  const company = query.data

  return (
    <Page>
      <PageHeader
        back={safeOrigin ? `${safeOrigin.pathname}${safeOrigin.search || ''}` : adminPath('/cong-ty')}
        backLabel={safeOrigin?.label || m.admin_company_list_origin_label()}
        title={company?.company_name || m.admin_company_detail_title()}
        meta={company && (
          <div className="flex flex-wrap items-center gap-2">
            <Avatar variant="logo" size="sm" src={company.logo_url || undefined} name={company.company_name} />
            <CodeBadge code={company.code} label={m.ui_code_company()} />
            <Badge>{m.admin_company_list_recruiter_count({ count: company.recruiter_count })}</Badge>
          </div>
        )}
      />
      <QueryState query={query} skeleton={<SkeletonBlock rows={6} />}>
        {(data) => <AdminCompanyDetail company={data} />}
      </QueryState>
    </Page>
  )
}
