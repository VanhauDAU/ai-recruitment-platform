import { useSearchParams } from 'react-router'
import { JobReportQueue } from '@/features/admin/job/review-job-reports'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'
import AdminJobList from './AdminJobList'

/** Hai tab trên cùng URL: danh sách tin và hàng chờ báo cáo (`?tab=reports` do menu/dashboard link tới). */
export default function AdminJobManagement() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'reports' ? 'reports' : 'jobs'

  return (
    <Tabs
      ariaLabel={m.admin_job_tabs_aria()}
      value={activeTab}
      panelClassName="pt-3"
      // Bộ lọc của tab này không áp cho tab kia nên đổi tab là bắt đầu lại.
      onChange={(tab) => setSearchParams(tab === 'reports' ? { tab } : {}, { replace: true })}
      items={[
        { value: 'jobs', label: m.admin_job_tab_jobs(), content: <AdminJobList /> },
        { value: 'reports', label: m.admin_job_tab_reports(), content: <JobReportQueue /> },
      ]}
    />
  )
}
