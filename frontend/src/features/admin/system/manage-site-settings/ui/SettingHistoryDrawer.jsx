import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Button, EmptyState, LoadingState, Sheet, SkeletonText } from '@/shared/ui/core'
import { getSettingHistory } from '../api/manage-site-settings.api'
import { formatSettingValue } from '../model/setting-values'

/** Lịch sử thay đổi một key (audit log); "Dùng lại" chỉ điền vào form, chưa lưu. */
export default function SettingHistoryDrawer({ setting, onClose, onUseValue }) {
  const [state, setState] = useState({ loading: true, rows: [], failed: false })

  useEffect(() => {
    if (!setting) return undefined
    let active = true
    setState({ loading: true, rows: [], failed: false })
    getSettingHistory(setting.key)
      .then((rows) => active && setState({ loading: false, rows, failed: false }))
      .catch(() => active && setState({ loading: false, rows: [], failed: true }))
    return () => { active = false }
  }, [setting])

  return (
    <Sheet
      open={Boolean(setting)}
      onClose={onClose}
      title={setting ? m.admin_settings_history_title({ label: setting.label }) : ''}
      label={m.admin_settings_help_history()}
    >
      {state.loading && <LoadingState delay={600} fallback={<SkeletonText lines={6} />} />}
      {state.failed && <Alert tone="danger" title={m.admin_settings_history_load_failed()} />}
      {!state.loading && !state.failed && state.rows.length === 0 && <EmptyState compact title={m.admin_settings_history_empty()} />}
      <ol className="grid gap-2.5">
        {state.rows.map((row) => (
          <li key={row.id} className="grid gap-1.5 rounded-lg border border-line px-3 py-2.5">
            <p className="text-xs text-fg-subtle">{formatDateTime(row.created_at)} · {row.actor}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 text-[13px]">
              <dt className="text-fg-subtle">{m.admin_settings_history_before()}</dt>
              <dd className="m-0 [overflow-wrap:anywhere]">{formatSettingValue(setting, row.before)}</dd>
              <dt className="text-fg-subtle">{m.admin_settings_history_after()}</dt>
              <dd className="m-0 [overflow-wrap:anywhere]">{formatSettingValue(setting, row.after)}</dd>
            </dl>
            {setting?.value_type !== 'image' && (
              <Button size="sm" className="justify-self-start" onClick={() => onUseValue(row.after)}>{m.admin_settings_history_use()}</Button>
            )}
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
