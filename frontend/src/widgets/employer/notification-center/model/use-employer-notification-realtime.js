import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { applicationKeys } from '@/entities/application/application'
import { employerNotificationKeys, employerNotificationOpensInNewTab } from '@/entities/notification/employer-notification'
import { useRealtimeEvents } from '@/shared/api/use-realtime'
import { announceNotice } from '@/shared/lib/incoming-notice'

/**
 * Sự kiện realtime của workspace NTD: thông báo mới làm mới chuông, sự kiện ứng tuyển làm
 * mới luôn danh sách hồ sơ để hồ sơ mới hiện ngay thay vì chờ polling; kèm toast mở nhanh.
 */
export function useEmployerNotificationRealtime() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  useRealtimeEvents((event) => {
    if (event.type === 'connected') {
      queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
      return
    }
    if (event.scope !== 'employer') return
    queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all })
    if (event.type !== 'notification.created') return
    const notice = event.notification || {}
    if (notice.event_type?.startsWith('application_')) {
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
    }
    const open = employerNotificationOpensInNewTab(notice.event_type)
      ? (path) => window.open(path, '_blank', 'noopener')
      : navigate
    announceNotice({ id: notice.public_id, title: notice.title, path: notice.action_path, onOpen: open })
  })
}
