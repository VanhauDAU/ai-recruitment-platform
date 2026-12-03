import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { recruiterNextAction } from '@/entities/account/admin-account'
import { useAdminAccess } from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Button, Tabs } from '@/shared/ui/core'
import { StatTiles } from '@/shared/ui/layout'
import { resolveActiveAdminAccountTab } from '../model/tab-state'
import { accountTabs } from './account-tabs'

const NEXT_ACTION_TONES = { critical: 'danger', warning: 'warning', info: 'info', muted: 'neutral' }

function EmployerStats({ account }) {
  const counts = account.section_counts || {}
  const items = [
    { key: 'jobs', label: m.admin_recruiter_count_jobs(), count: counts.jobs },
    { key: 'campaigns', label: m.admin_recruiter_count_campaigns(), count: counts.campaigns },
    { key: 'documents', label: m.admin_recruiter_count_documents(), count: counts.verification_documents },
    { key: 'sessions', label: m.admin_recruiter_open_sessions(), count: account.active_session_count },
  ]
  return (
    <StatTiles
      ariaLabel={m.admin_recruiter_stats_label()}
      className="grid-cols-2 sm:grid-cols-4"
      items={items.map((item) => ({ ...item, count: formatNumber(item.count ?? 0) }))}
    />
  )
}

// Ô số liệu ứng viên là lối tắt sang tab tương ứng; ô của tab đang mở được nhấn.
const CANDIDATE_STATS = [
  { value: 'cvs', label: m.admin_candidate_count_cvs, count: (account) => account.section_counts?.cvs },
  { value: 'applications', label: m.admin_candidate_count_applications, count: (account) => account.section_counts?.applications },
  { value: 'consents', label: m.admin_candidate_count_consents, count: (account) => account.section_counts?.consents },
  { value: 'security', label: m.admin_recruiter_open_sessions, count: (account) => account.active_session_count },
]

function CandidateStats({ account, activeTab, onOpenTab }) {
  return (
    <StatTiles
      ariaLabel={m.admin_candidate_stats_label()}
      className="grid-cols-2 sm:grid-cols-4"
      value={activeTab}
      onChange={(tab) => onOpenTab(tab || 'overview')}
      items={CANDIDATE_STATS.map((item) => ({
        key: item.value,
        value: item.value,
        label: item.label(),
        count: formatNumber(item.count(account) ?? 0),
      }))}
    />
  )
}

/** Nội dung trang chi tiết tài khoản (đầu trang do page vẽ): số liệu, việc cần làm và các tab theo vai trò. */
export default function AdminAccountDetail({ account }) {
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab') || 'overview'

  const openTab = (tab, params = {}) => {
    const next = new URLSearchParams(searchParams)
    if (tab === 'overview') next.delete('tab')
    else next.set('tab', tab)
    if (tab !== 'verification') next.delete('company_update')
    if (tab !== 'activity') next.delete('activity_category')
    Object.entries(params).forEach(([key, value]) => next.set(key, value))
    setSearchParams(next)
  }
  const tabs = accountTabs({ account, isSuperuser, companyUpdate: searchParams.get('company_update') || '', onOpenTab: openTab })
  const activeTab = resolveActiveAdminAccountTab(tabs, requestedTab)
  const nextAction = account.role === 'employer' ? recruiterNextAction(account) : null

  // Link trỏ vào tab không có ở vai trò này: thay URL bằng tab thật đang hiện.
  useEffect(() => {
    if (requestedTab === activeTab) return
    const next = new URLSearchParams(searchParams)
    if (activeTab === 'overview') next.delete('tab')
    else next.set('tab', activeTab)
    setSearchParams(next, { replace: true })
  }, [activeTab, requestedTab, searchParams, setSearchParams])

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {account.role === 'employer' && <EmployerStats account={account} />}
      {account.role === 'candidate' && <CandidateStats account={account} activeTab={activeTab} onOpenTab={openTab} />}
      {nextAction && nextAction.tone !== 'none' && (
        <Alert
          tone={NEXT_ACTION_TONES[nextAction.tone]}
          title={`Việc cần làm: ${nextAction.label}`}
          action={nextAction.cta && activeTab !== nextAction.cta.tab && (
            <Button size="sm" variant="primary" onClick={() => openTab(nextAction.cta.tab, nextAction.cta.params)}>
              {nextAction.cta.label}
            </Button>
          )}
        />
      )}
      <Tabs
        items={tabs}
        value={activeTab}
        onChange={(tab) => openTab(tab)}
        ariaLabel={m.admin_account_tabs_aria()}
        panelClassName="pt-4"
      />
    </div>
  )
}
