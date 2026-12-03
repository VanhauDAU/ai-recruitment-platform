import { useSearchParams } from 'react-router'
import { recruiterVerificationMeta } from '@/entities/company/admin-company'
import { CompanyContentChangeQueue } from '@/features/admin/company/review-company-content-changes'
import { adminPath } from '@/shared/config/portals'
import { Badge, TextLink, Tabs } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import AdminCompanyJoinRequestQueue from './AdminCompanyJoinRequestQueue'
import CompanyJobs from './CompanyJobs'
import CompanyOverviewPanel from './CompanyOverviewPanel'
import CompanyPublicPage from './CompanyPublicPage'
import CompanyRecruitersPanel from './CompanyRecruitersPanel'

function RecruiterVerificationPanel({ company }) {
  return (
    <Panel title="Xác thực nhà tuyển dụng" description="Theo dõi hồ sơ xác thực riêng của từng owner và member trong công ty.">
      <div className="grid max-w-2xl gap-3">
        {Object.entries(company.recruiter_verification_summary || {}).map(([status, count]) => {
          const meta = recruiterVerificationMeta(status)
          return (
            <div key={status} className="flex items-center justify-between gap-4">
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <strong>{count}</strong>
            </div>
          )
        })}
        <TextLink className="pt-1 font-semibold" to={`${adminPath('/nha-tuyen-dung')}?tab=verification&company=${company.public_id}`}>
          Mở hàng chờ xác thực NTD
        </TextLink>
      </div>
    </Panel>
  )
}

/** Các tab của hồ sơ công ty; tab nằm trên URL (`?tab=`) vì hàng chờ và thông báo link thẳng tới. */
export default function AdminCompanyDetail({ company }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const setTab = (tab) => {
    const next = new URLSearchParams(searchParams)
    next.delete('page')
    if (tab === 'overview') next.delete('tab')
    else next.set('tab', tab)
    setSearchParams(next)
  }
  const tabs = [
    { value: 'overview', label: 'Tổng quan', content: <CompanyOverviewPanel company={company} /> },
    { value: 'recruiters', label: `Nhà tuyển dụng (${company.recruiter_count})`, content: <CompanyRecruitersPanel company={company} /> },
    { value: 'verification', label: 'Xác thực NTD', content: <RecruiterVerificationPanel company={company} /> },
    {
      value: 'updates',
      label: `Yêu cầu cập nhật (${company.pending_update_count})`,
      content: (
        <Panel title="Yêu cầu cập nhật thông tin">
          <TextLink className="font-semibold" to={`${adminPath('/cong-ty')}?tab=updates&company=${company.public_id}`}>
            Xem yêu cầu cập nhật của công ty
          </TextLink>
        </Panel>
      ),
    },
    {
      value: 'content-changes',
      label: 'Thay đổi nội dung',
      content: (
        <Panel flush title="Thay đổi nội dung trang công ty">
          <CompanyContentChangeQueue companyPublicId={company.public_id} />
        </Panel>
      ),
    },
    { value: 'join-requests', label: 'Yêu cầu tham gia', content: <AdminCompanyJoinRequestQueue companyPublicId={company.public_id} /> },
    { value: 'jobs', label: 'Tin tuyển dụng', content: <CompanyJobs company={company} /> },
    { value: 'public-page', label: 'Trang công khai', content: <CompanyPublicPage company={company} /> },
  ]
  const requested = searchParams.get('tab')
  const active = tabs.some((tab) => tab.value === requested) ? requested : 'overview'

  return <Tabs value={active} onChange={setTab} items={tabs} panelClassName="pt-4" />
}
