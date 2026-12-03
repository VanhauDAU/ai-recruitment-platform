import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import {
  adminAccessKeys,
  auditActionLabel,
  AUDIT_ACTION_LABELS,
  downloadAdminAuditLogs,
  useAdminAccess,
} from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { SECURITY_EVENT_KINDS, securityEventKeys, securityEventKindLabel } from '@/entities/system/security-event'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toast } from '@/shared/lib/toast'
import { Button, DateRangePicker, Input, SearchInput, Segmented, Select, Tabs } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'
import AuditActionTable from './AuditActionTable'
import SecurityEventTable from './SecurityEventTable'
import './security-audit.css'

const LIST_KEYS = ['tab', 'scope', 'q', 'action', 'kind', 'ip', 'date_from', 'date_to', 'ordering']
const ACTION_OPTIONS = [
  { value: '', label: m.admin_security_filter_action_all() },
  ...Object.keys(AUDIT_ACTION_LABELS).map((code) => ({ value: code, label: auditActionLabel(code) })),
]
const KIND_OPTIONS = [
  { value: '', label: m.admin_security_kind_all() },
  ...SECURITY_EVENT_KINDS.map((code) => ({ value: code, label: securityEventKindLabel(code) })),
]

// Mỗi tab chỉ gửi bộ lọc mà API của nó hiểu.
const pick = (params, keys) => Object.fromEntries(Object.entries(params).filter(([key]) => keys.includes(key)))
const ACTION_PARAMS = ['page', 'q', 'action', 'ip', 'date_from', 'date_to', 'ordering']
const FILTER_KEYS = ['q', 'action', 'kind', 'ip', 'date_from', 'date_to']
const EVENT_PARAMS = ['page', 'kind', 'ip', 'date_from', 'date_to', 'ordering']

/** Trang Nhật ký kiểm toán: thao tác quản trị (mọi admin, của mình) + sự kiện bảo mật (superuser). */
export default function SecurityAuditLog() {
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const list = useListParams({ keys: LIST_KEYS })
  const tab = isSuperuser && list.filters.tab === 'events' ? 'events' : 'actions'
  const scope = isSuperuser && list.filters.scope !== 'mine' ? 'all' : 'mine'
  // Tab và phạm vi là chế độ xem, không phải bộ lọc: "Xóa bộ lọc" giữ nguyên chúng.
  const hasFilters = FILTER_KEYS.some((key) => list.filters[key])
  const clear = () => list.set(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])))
  const actionList = { ...list, hasFilters, clear, params: pick(list.params, ACTION_PARAMS) }
  const eventList = { ...list, hasFilters, clear, params: pick(list.params, EVENT_PARAMS) }

  // Bảng nằm trong component con: tải lại theo khóa query của tab đang mở. CSV đã có nút xuất phía server.
  const queryClient = useQueryClient()
  const tableKey = tab === 'actions' ? adminAccessKeys.auditLogs() : securityEventKeys.all
  const refreshing = useIsFetching({ queryKey: tableKey }) > 0
  const dataActions = (
    <DataActions allowExport={false} allowPrint={false} onRefresh={() => queryClient.invalidateQueries({ queryKey: tableKey })} refreshing={refreshing} />
  )

  const exportMutation = useMutation({
    mutationFn: () => downloadAdminAuditLogs({ ...actionList.params, scope }),
    onSuccess: (blob) => triggerBlobDownload(blob, `nhat-ky-quan-tri-${new Date().toISOString().slice(0, 10)}.csv`),
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_security_export_failed())),
  })

  const filterControls = (filterSelect) => (
    <>
      <div className="sa-field">{filterSelect}</div>
      <div className="sa-field sa-field--range">
        <DateRangePicker
          aria-label={`${m.admin_security_filter_from()} – ${m.admin_security_filter_to()}`}
          placeholder={`${m.admin_security_filter_from()} – ${m.admin_security_filter_to()}`}
          value={list.filters.date_from ? { from: list.filters.date_from, to: list.filters.date_to } : undefined}
          onChange={({ from, to }) => list.set({ date_from: from, date_to: to || from })}
        />
      </div>
      {hasFilters && <Button variant="ghost" onClick={clear}>{m.admin_security_clear_filters()}</Button>}
    </>
  )

  return (
    <div className="grid gap-4">
      {isSuperuser && (
        <Tabs
          ariaLabel={m.admin_security_tabs_aria()}
          value={tab}
          onChange={(next) => list.set({ tab: next === 'actions' ? '' : next, kind: '', action: '', q: '', ordering: '' })}
          items={[
            { value: 'actions', label: m.admin_security_tab_actions() },
            { value: 'events', label: m.admin_security_tab_events() },
          ]}
        />
      )}
      <Panel flush>
        {tab === 'actions' ? (
          <>
            <Toolbar
              start={(
                <SearchInput
                  value={list.search}
                  onChange={list.setSearch}
                  aria-label={m.admin_security_search_aria()}
                  placeholder={m.admin_security_search_placeholder()}
                />
              )}
              end={(
                <>
                  {isSuperuser && (
                    <>
                      <Segmented
                        aria-label={m.admin_security_scope_aria()}
                        size="sm"
                        value={scope}
                        onChange={(next) => list.set({ scope: next === 'all' ? '' : next })}
                        options={[
                          { value: 'all', label: m.admin_security_scope_all() },
                          { value: 'mine', label: m.admin_security_scope_mine() },
                        ]}
                      />
                      <Button size="sm" icon={<Download aria-hidden />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
                        {m.admin_security_export()}
                      </Button>
                    </>
                  )}
                  {dataActions}
                </>
              )}
            >
              {filterControls(
                <Select
                  aria-label={m.admin_security_filter_action()}
                  value={list.filters.action}
                  options={ACTION_OPTIONS}
                  onChange={(action) => list.set({ action })}
                />,
              )}
            </Toolbar>
            <AuditActionTable list={actionList} scope={scope} />
          </>
        ) : (
          <>
            <Toolbar
              start={(
                <Input
                  key={list.filters.ip}
                  aria-label={m.admin_security_filter_ip()}
                  placeholder={m.admin_security_filter_ip()}
                  defaultValue={list.filters.ip}
                  onBlur={(event) => list.set({ ip: event.target.value.trim() })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') list.set({ ip: event.currentTarget.value.trim() })
                  }}
                />
              )}
              end={dataActions}
            >
              {filterControls(
                <Select
                  aria-label={m.admin_security_col_event()}
                  value={list.filters.kind}
                  options={KIND_OPTIONS}
                  onChange={(kind) => list.set({ kind })}
                />,
              )}
            </Toolbar>
            <SecurityEventTable list={eventList} />
          </>
        )}
      </Panel>
    </div>
  )
}
