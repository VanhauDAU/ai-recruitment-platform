import { useSearchParams } from 'react-router'
import { JobReportQueue } from '@/features/admin/job/review-job-reports'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'
import AdminJobList from './AdminJobList'

export default function AdminJobManagement() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'reports' ? 'reports' : 'jobs'

  return (
    <Tabs
      ariaLabel={m.admin_job_tabs_aria()}
      value={activeTab}
      panelClassName="pt-3"
      onChange={(tab) => setSearchParams(tab === 'reports' ? { tab } : {}, { replace: true })}
      items={[
        { value: 'jobs', label: m.admin_job_tab_jobs(), content: <AdminJobList /> },
        { value: 'reports', label: m.admin_job_tab_reports(), content: <JobReportQueue /> },
      ]}
    />
  )
}
