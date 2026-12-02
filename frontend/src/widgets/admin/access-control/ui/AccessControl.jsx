import { useSearchParams } from 'react-router'
import { SystemParametersPanel } from '@/features/admin/system/manage-site-settings'
import { IpRulesManager } from '@/features/admin/security/manage-ip-rules'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import AdminsTab from './AdminsTab'
import PermissionMatrixTab from './PermissionMatrixTab'

const TABS = ['admins', 'invitations', 'ip', 'matrix', 'policy']

/**
 * Kiểm soát truy cập (superuser): quản trị viên + TOTP, lời mời, quy tắc IP, ma trận quyền,
 * chính sách. `invitations` là panel lời mời do page truyền vào (widget khác sở hữu).
 */
export default function AccessControl({ invitations = null }) {
  const [params, setParams] = useSearchParams()
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'admins'
  const page = Math.max(Number(params.get('page')) || 1, 1)
  const go = (next) => setParams(next === 'admins' ? {} : { tab: next })

  return (
    <div className="grid gap-4">
      <Tabs
        ariaLabel={m.admin_access_tabs_aria()}
        value={tab}
        onChange={go}
        items={[
          { value: 'admins', label: m.admin_access_tab_admins() },
          ...(invitations ? [{ value: 'invitations', label: m.admin_access_tab_invitations() }] : []),
          { value: 'ip', label: m.admin_access_tab_ip() },
          { value: 'matrix', label: m.admin_access_tab_matrix() },
          { value: 'policy', label: m.admin_access_tab_policy() },
        ]}
      />
      {tab === 'policy' ? (
        <SystemParametersPanel />
      ) : (
        <Panel flush>
          {tab === 'admins' && <AdminsTab page={page} onPage={(next) => setParams(next > 1 ? { page: String(next) } : {})} />}
          {tab === 'invitations' && invitations}
          {tab === 'ip' && <IpRulesManager />}
          {tab === 'matrix' && <PermissionMatrixTab />}
        </Panel>
      )}
    </div>
  )
}
