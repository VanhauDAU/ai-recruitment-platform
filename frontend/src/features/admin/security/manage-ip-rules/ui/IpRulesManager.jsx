import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe } from 'lucide-react'
import { useState } from 'react'
import { createIpRule, deleteIpRule, getIpRules, securityAlertKeys } from '@/entities/system/security-alert'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Alert, Badge, Button, EmptyState, Field, Input, QueryState, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Toolbar } from '@/shared/ui/layout'

const HOUR = 3600 * 1000
const DURATIONS = [
  { value: '1h', label: m.admin_ip_duration_1h(), ms: HOUR },
  { value: '24h', label: m.admin_ip_duration_24h(), ms: 24 * HOUR },
  { value: '7d', label: m.admin_ip_duration_7d(), ms: 7 * 24 * HOUR },
  { value: 'never', label: m.admin_ip_never(), ms: null },
]
const ACTIONS = [
  { value: 'block', label: m.admin_ip_action_block() },
  { value: 'allow_admin', label: m.admin_ip_action_allow_admin() },
]
const EXPORT_COLUMNS = [
  { key: 'cidr', label: m.admin_ip_cidr() },
  { label: m.admin_ip_action(), value: (rule) => (rule.action === 'block' ? m.admin_ip_action_block() : m.admin_ip_action_allow_admin()) },
  { key: 'reason', label: m.admin_ip_reason() },
  { label: m.admin_ip_source(), value: (rule) => (rule.source === 'auto' ? m.admin_ip_source_auto() : rule.created_by_email || m.admin_ip_source_manual()) },
  { label: m.admin_ip_expires(), value: (rule) => rule.expires_at || m.admin_ip_never() },
]
const EMPTY = { cidr: '', action: 'block', reason: '', duration: '24h' }

/** Danh sách và form thêm quy tắc IP (chặn / cho phép vào quản trị). */
export default function IpRulesManager() {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(EMPTY)
  const query = useQuery({ queryKey: securityAlertKeys.ipRules, queryFn: ({ signal }) => getIpRules({ signal }) })
  const rules = query.data || []
  const refresh = () => queryClient.invalidateQueries({ queryKey: securityAlertKeys.ipRules })
  const onError = (error) => toast.error(getApiErrorMessage(error, m.admin_access_load_error()))
  const create = useMutation({
    mutationFn: () => {
      const duration = DURATIONS.find((item) => item.value === draft.duration)
      return createIpRule({
        cidr: draft.cidr.trim(),
        action: draft.action,
        reason: draft.reason.trim(),
        expires_at: duration?.ms ? new Date(Date.now() + duration.ms).toISOString() : null,
      })
    },
    onSuccess: () => {
      toast.success(m.admin_ip_added())
      setDraft(EMPTY)
      refresh()
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: (rule) => deleteIpRule(rule.id),
    onSuccess: () => {
      toast.success(m.admin_ip_removed())
      refresh()
    },
    onError,
  })
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value?.target ? value.target.value : value }))

  const columns = [
    { key: 'cidr', title: m.admin_ip_cidr(), card: 'title', render: (rule) => <code>{rule.cidr}</code> },
    {
      key: 'action',
      title: m.admin_ip_action(),
      render: (rule) => (
        <Badge tone={rule.action === 'block' ? 'danger' : 'success'}>
          {rule.action === 'block' ? m.admin_ip_action_block() : m.admin_ip_action_allow_admin()}
        </Badge>
      ),
    },
    { key: 'reason', title: m.admin_ip_reason(), minWidth: 200, render: (rule) => rule.reason },
    { key: 'source', title: m.admin_ip_source(), render: (rule) => (rule.source === 'auto' ? m.admin_ip_source_auto() : rule.created_by_email || m.admin_ip_source_manual()) },
    { key: 'expires_at', title: m.admin_ip_expires(), render: (rule) => (rule.expires_at ? formatDateTime(rule.expires_at) : m.admin_ip_never()) },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (rule) => (
        <Button size="sm" variant="ghost" danger loading={remove.isPending && remove.variables?.id === rule.id} onClick={() => remove.mutate(rule)}>
          {m.admin_ip_remove()}
        </Button>
      ),
    },
  ]

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          create.mutate()
        }}
      >
        <Toolbar
          start={(
            <Field label={m.admin_ip_cidr()}>
              <Input required placeholder="203.0.113.7 · 198.51.100.0/24" value={draft.cidr} onChange={set('cidr')} />
            </Field>
          )}
          end={<Button type="submit" variant="primary" loading={create.isPending} disabled={!draft.cidr.trim() || !draft.reason.trim()}>{m.admin_ip_add()}</Button>}
        >
          <Field label={m.admin_ip_action()}><Select value={draft.action} options={ACTIONS} onChange={set('action')} /></Field>
          <Field label={m.admin_ip_duration()}><Select value={draft.duration} options={DURATIONS} onChange={set('duration')} /></Field>
          <Field label={m.admin_ip_reason()}><Input required maxLength={500} value={draft.reason} onChange={set('reason')} /></Field>
        </Toolbar>
      </form>
      <div className="flex flex-wrap items-start gap-2 px-3 pt-3">
        <Alert tone="info" title={m.admin_ip_allow_hint()} className="min-w-0 flex-1 basis-64" />
        <DataActions
          rows={rules}
          columns={EXPORT_COLUMNS}
          filename="quy-tac-ip"
          exportLabel={m.admin_ip_export({ count: rules.length })}
          onRefresh={() => query.refetch()}
          refreshing={query.isFetching}
        />
      </div>
      <QueryState
        query={query}
        errorTitle={m.admin_access_load_error()}
        empty={<EmptyState icon={<Globe />} title={m.admin_ip_empty()} />}
      >
        {(data) => <DataTable columns={columns} rows={data} rowKey="id" caption={m.admin_access_tab_ip()} />}
      </QueryState>
    </>
  )
}
