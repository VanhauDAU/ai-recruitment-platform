import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { adminCompanyKeys, getAdminCompanySummary } from '@/entities/company/admin-company'
import { CompanyContentChangeQueue } from '@/features/admin/company/review-company-content-changes'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import AdminCompanyDirectory from './AdminCompanyDirectory'
import AdminCompanyJoinRequestQueue from './AdminCompanyJoinRequestQueue'
import AdminCompanyUpdateQueue from './AdminCompanyUpdateQueue'

// `tab` nằm trên URL vì menu, hàng chờ ở bảng điều khiển và chuông thông báo link thẳng tới.
const TABS = ['updates', 'content-changes', 'join-requests']
const DIRECTORY_KEYS = ['q', 'recruiter_verification_status', 'has_owner', 'ordering']
const UPDATE_KEYS = ['company', 'update_q', 'update_status', 'update_ordering']

export default function AdminCompanyWorkspace() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const activeTab = TABS.includes(requestedTab) ? requestedTab : 'directory'
  const summary = useQuery({
    queryKey: adminCompanyKeys.summary,
    queryFn: ({ signal }) => getAdminCompanySummary({ signal }),
  })

  const changeTab = (tab) => {
    const next = new URLSearchParams(searchParams)
    const stale = tab === 'directory' ? UPDATE_KEYS : DIRECTORY_KEYS
    ;[...stale, 'page'].forEach((key) => next.delete(key))
    if (tab === 'directory') next.delete('tab')
    else next.set('tab', tab)
    setSearchParams(next)
  }

  return (
    <Tabs
      value={activeTab}
      onChange={changeTab}
      panelClassName="pt-4"
      items={[
        { value: 'directory', label: m.admin_company_list_tab_directory(), content: <AdminCompanyDirectory onOpenTab={changeTab} /> },
        { value: 'updates', label: m.admin_company_list_tab_updates(), content: <AdminCompanyUpdateQueue /> },
        {
          value: 'content-changes',
          label: m.admin_company_list_tab_content(),
          count: summary.data?.unreviewed_content_changes || undefined,
          content: (
            <Panel
              flush
              title="Hậu kiểm nội dung trang công ty"
              description="Nội dung trang công ty lên trang ngay khi nhà tuyển dụng lưu. Xem lại theo lô, hoàn tác nội dung vi phạm và bật duyệt trước cho công ty tái phạm."
            >
              <CompanyContentChangeQueue />
            </Panel>
          ),
        },
        { value: 'join-requests', label: m.admin_company_list_tab_join(), content: <AdminCompanyJoinRequestQueue /> },
      ]}
    />
  )
}
