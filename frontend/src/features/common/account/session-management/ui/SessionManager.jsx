import { MonitorIcon, SmartphoneIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, QueryState, SkeletonText } from '@/shared/ui/core'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { listSessions, revokeOtherSessions, revokeSession } from '../api/session-management.api'
import { sessionManagementKeys } from '../api/session-management.keys'
import { groupSessions } from '../model/group-sessions'

const MOBILE_DEVICE = /iphone|ipad|android|mobile/i

function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return m.account_sessions_just_now()
  if (mins < 60) return m.account_sessions_minutes_ago({ count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return m.account_sessions_hours_ago({ count: hours })
  return m.account_sessions_days_ago({ count: Math.floor(hours / 24) })
}

/**
 * Thiết bị đang đăng nhập và đăng xuất từ xa. `heading={false}` khi nơi dùng đã đặt tiêu đề
 * (Panel cài đặt NTD); nút "đăng xuất thiết bị khác" khi đó nằm trên danh sách.
 */
export default function SessionManager({ heading = true }) {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: sessionManagementKeys.active, queryFn: listSessions })
  const sessions = groupSessions(Array.isArray(query.data) ? query.data : [])
  const invalidate = () => queryClient.invalidateQueries({ queryKey: sessionManagementKeys.all })
  const revokeOne = useMutation({
    mutationFn: revokeSession,
    onSuccess: () => { toast.success(m.account_sessions_revoked()); invalidate() },
    onError: () => toast.error(m.account_sessions_revoke_failed()),
  })
  const revokeOthers = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: () => { toast.success(m.account_sessions_others_revoked()); invalidate() },
    onError: () => toast.error(m.account_sessions_others_revoke_failed()),
  })
  const hasOthers = sessions.some((session) => !session.current)
  const revokeOthersButton = hasOthers && (
    <ConfirmAction
      title={m.account_sessions_revoke_others()}
      description={m.account_sessions_revoke_others_desc()}
      confirmText={m.account_sessions_sign_out()}
      danger
      onConfirm={() => revokeOthers.mutateAsync()}
    >
      <Button danger size="sm" loading={revokeOthers.isPending}>{m.account_sessions_revoke_others()}</Button>
    </ConfirmAction>
  )

  return (
    <div className="ds-native flex max-w-3xl flex-col gap-4">
      {heading ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-fg">{m.account_sessions_title()}</h3>
            <p className="text-sm text-fg-subtle">{m.account_sessions_subtitle()}</p>
          </div>
          {revokeOthersButton}
        </div>
      ) : revokeOthersButton && <div className="flex justify-end">{revokeOthersButton}</div>}

      <QueryState
        query={query}
        skeleton={<SkeletonText lines={4} />}
        empty={<EmptyState compact icon={<MonitorIcon />} title={m.account_sessions_empty()} />}
        isEmpty={() => sessions.length === 0}
      >
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
          {sessions.map((session) => {
            const DeviceIcon = MOBILE_DEVICE.test(session.device_label || '') ? SmartphoneIcon : MonitorIcon
            return (
              <li key={session.id} className="flex items-center justify-between gap-3 p-3 sm:p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-lg ${session.current ? 'bg-brand-soft text-brand-strong' : 'bg-subtle text-fg-subtle'}`}>
                    <DeviceIcon aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-fg">
                      {session.device_label}
                      {session.current && <Badge tone="success">{m.account_sessions_this_device()}</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-fg-subtle">
                      {session.ip_address && `${session.ip_address} · `}
                      {m.account_sessions_active({ time: timeAgo(session.last_seen_at) })}
                    </p>
                  </div>
                </div>
                {!session.current && (
                  <ConfirmAction
                    title={m.account_sessions_revoke_title()}
                    description={<>{m.account_sessions_revoke_desc_before()}<strong>{session.device_label}</strong>{m.account_sessions_revoke_desc_after()}</>}
                    confirmText={m.account_sessions_sign_out()}
                    danger
                    onConfirm={() => revokeOne.mutateAsync(session.id)}
                  >
                    <Button size="sm" danger loading={revokeOne.isPending && revokeOne.variables === session.id}>{m.account_sessions_sign_out()}</Button>
                  </ConfirmAction>
                )}
              </li>
            )
          })}
        </ul>
      </QueryState>
    </div>
  )
}
