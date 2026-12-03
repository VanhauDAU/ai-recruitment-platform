import { useState } from 'react'
import { Tabs } from '@/shared/ui/core'
import AdminJobChangeReview from './AdminJobChangeReview'
import AdminJobContentSections from './AdminJobContentSections'
import AdminJobDecisionDock from './AdminJobDecisionDock'
import AdminJobHistory from './AdminJobHistory'
import AdminJobReviewPanels from './AdminJobReviewPanels'
import AdminJobReviewSummary from './AdminJobReviewSummary'

const TABS = [
  { key: 'changes', label: 'Thay đổi' },
  { key: 'content', label: 'Nội dung' },
  { key: 'conditions', label: 'Điều kiện' },
  { key: 'workplace', label: 'Địa điểm' },
  { key: 'employer', label: 'Nhà tuyển dụng' },
  { key: 'contact', label: 'Nhận hồ sơ' },
  { key: 'reports', label: 'Báo cáo' },
  { key: 'history', label: 'Lịch sử' },
]

function TabContent({ job, tab }) {
  if (tab === 'changes') return <AdminJobChangeReview job={job} />
  if (tab === 'history') return <AdminJobHistory job={job} />
  if (['employer', 'contact', 'reports'].includes(tab)) return <AdminJobReviewPanels job={job} tab={tab} />
  return <AdminJobContentSections job={job} tab={tab} />
}

/**
 * Hồ sơ kiểm duyệt một tin: thanh quyết định dính trên cùng, nội dung theo tab, tóm tắt bên phải.
 * Tin NTD sửa sau khi đăng mở sẵn tab "Thay đổi".
 */
export default function AdminJobDetail({ job }) {
  const changeCount = job.content_changes?.changed_count || 0
  const [tab, setTab] = useState(changeCount > 0 ? 'changes' : 'content')
  const counts = { changes: changeCount, reports: job.pending_report_count || 0 }

  return (
    <div className="grid gap-3">
      <AdminJobDecisionDock job={job} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Tabs
          ariaLabel="Phần hồ sơ tin tuyển dụng"
          className="min-w-0"
          value={tab}
          onChange={setTab}
          panelClassName="pt-3"
          items={TABS.map((item) => ({
            value: item.key,
            label: item.label,
            count: counts[item.key] || undefined,
            content: <TabContent job={job} tab={item.key} />,
          }))}
        />
        <AdminJobReviewSummary job={job} />
      </div>
    </div>
  )
}
