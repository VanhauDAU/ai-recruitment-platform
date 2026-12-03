import { CircleHelpIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Alert, Badge, LoadingState, SkeletonText, Tooltip } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { getSystemParameters } from '../api/manage-site-settings.api'

/** Bảng thông số chỉ đọc do .env/mã nguồn quyết định (không bao giờ có secret). */
export default function SystemParametersPanel() {
  const [state, setState] = useState({ loading: true, groups: [], failed: false })

  useEffect(() => {
    let active = true
    getSystemParameters()
      .then((groups) => active && setState({ loading: false, groups, failed: false }))
      .catch(() => active && setState({ loading: false, groups: [], failed: true }))
    return () => { active = false }
  }, [])

  return (
    <Panel title={m.admin_settings_system_title()} description={m.admin_settings_system_description()}>
      {state.loading && <LoadingState delay={600} fallback={<SkeletonText lines={6} />} />}
      {state.failed && <Alert tone="danger" title={m.admin_settings_system_load_failed()} />}
      <div className="grid gap-3">
        {state.groups.map((group) => (
          <div key={group.key}>
            <p className="mb-1 text-[13px] font-semibold">{group.label}</p>
            <dl>
              {group.items.map((item) => (
                <div key={item.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line py-2 text-[13px]">
                  <dt className="flex items-center gap-1.5">
                    {item.label}
                    {item.help && (
                      <Tooltip content={item.help}>
                        <button type="button" aria-label={item.help} className="inline-flex text-fg-subtle">
                          <CircleHelpIcon aria-hidden className="size-3.5" />
                        </button>
                      </Tooltip>
                    )}
                  </dt>
                  <dd className="m-0 flex items-center gap-2">
                    <strong>{item.value}</strong>
                    <Badge className="font-mono text-[11px]">
                      {item.source === 'code' ? m.admin_settings_system_source_code() : item.key}
                    </Badge>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Panel>
  )
}
