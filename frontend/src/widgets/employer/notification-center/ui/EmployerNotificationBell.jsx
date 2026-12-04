import { BellIcon } from 'lucide-react'
import { NotificationListItem, NotificationSoundToggle } from '@/entities/notification/notification'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  employerNotificationKeys,
  employerNotificationOpensInNewTab,
  employerNotificationTone,
  getEmployerNotifications,
  getEmployerNotificationUnreadCount,
  markEmployerNotificationRead,
} from '@/entities/notification/employer-notification'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { CountBadge, EmptyState, IconButton, Popover, QueryState, SkeletonText, TextLink } from '@/shared/ui/core'
import { useEmployerNotificationRealtime } from '../model/use-employer-notification-realtime'
import './notification-bell.css'

// Dự phòng khi socket đóng (mạng chặn WebSocket, server realtime bảo trì).
const FALLBACK_POLL_MS = 60_000

/** Chuông của workspace NTD: số chưa đọc luôn cập nhật, 5 thông báo mới nhất tải khi mở. */
export default function EmployerNotificationBell() {
  const queryClient = useQueryClient()
  const live = useRealtimeOpen()
  const [open, setOpen] = useState(false)
  useEmployerNotificationRealtime()
  const unreadQuery = useQuery({
    queryKey: employerNotificationKeys.unread(),
    queryFn: getEmployerNotificationUnreadCount,
    refetchInterval: live ? false : FALLBACK_POLL_MS,
  })
  const listQuery = useQuery({
    queryKey: employerNotificationKeys.list({ page: 1 }),
    queryFn: () => getEmployerNotifications({ page: 1 }),
    enabled: open,
  })
  const readMutation = useMutation({
    mutationFn: markEmployerNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all }),
  })
  const unread = unreadQuery.data?.count || 0

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={380}
      flush
      trigger={(
        <IconButton label={unread ? m.employer_workspace_notifications_unread({ count: unread }) : m.employer_workspace_title_notifications()} className="nb-trigger">
          <BellIcon aria-hidden />
          <CountBadge count={unread} className="nb-trigger__count" aria-hidden />
        </IconButton>
      )}
    >
      <div className="nb-head">
        <strong>{m.employer_workspace_notifications_heading()}</strong>
        <span className="nb-head__actions">
          <TextLink to={employerAppPath('/thong-bao')} onClick={() => setOpen(false)}>{m.employer_workspace_dash_view_all()}</TextLink>
          <NotificationSoundToggle />
        </span>
      </div>
      <div className="nb-list">
        <QueryState
          query={listQuery}
          skeleton={<div className="nb-pad"><SkeletonText lines={3} /></div>}
          empty={<EmptyState compact title={m.employer_workspace_notifications_empty()} />}
          errorTitle={m.employer_workspace_notifications_load_error_short()}
        >
          {(data) => data.results.slice(0, 5).map((item) => (
            <NotificationListItem
              key={item.public_id}
              item={item}
              tone={employerNotificationTone(item.event_type)}
              newTab={employerNotificationOpensInNewTab(item.event_type)}
              time={item.created_at}
              compact
              onOpen={(value) => {
                setOpen(false)
                if (!value.is_read) readMutation.mutate(value.public_id)
              }}
            />
          ))}
        </QueryState>
      </div>
    </Popover>
  )
}
