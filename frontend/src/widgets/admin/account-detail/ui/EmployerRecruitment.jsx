import { useState } from 'react'
import { Tabs } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import AccountResourceTable from './AccountResourceTable'

/** Tab "Tuyển dụng": tin và chiến dịch của nhà tuyển dụng, mỗi loại một bảng. */
export default function EmployerRecruitment({ publicId }) {
  const [tab, setTab] = useState('jobs')
  return (
    <Panel flush>
      <Tabs
        variant="pill"
        value={tab}
        onChange={setTab}
        listClassName="px-4 pt-3"
        panelClassName="pt-3"
        items={[
          { value: 'jobs', label: 'Tin tuyển dụng', content: <AccountResourceTable publicId={publicId} resource="jobs" /> },
          { value: 'campaigns', label: 'Chiến dịch', content: <AccountResourceTable publicId={publicId} resource="campaigns" /> },
        ]}
      />
    </Panel>
  )
}
