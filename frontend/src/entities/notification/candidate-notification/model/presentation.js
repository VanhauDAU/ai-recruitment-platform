import {
  BookmarkIcon,
  BriefcaseBusinessIcon,
  CalendarCheckIcon,
  CalendarClockIcon,
  CircleXIcon,
  DownloadIcon,
  EyeIcon,
  PartyPopperIcon,
  SendIcon,
  StarIcon,
  UserPlusIcon,
} from 'lucide-react'

// [tone, icon] theo loại sự kiện; tone khớp bảng màu của `NotificationListItem` (entities/notification/notification).
const EVENT_VISUALS = {
  application_submitted: ['info', SendIcon],
  application_viewed: ['info', EyeIcon],
  application_cv_downloaded: ['info', DownloadIcon],
  application_shortlisted: ['success', StarIcon],
  application_interviewed: ['success', CalendarCheckIcon],
  application_accepted: ['success', PartyPopperIcon],
  application_rejected: ['warning', CircleXIcon],
  talent_pool_saved: ['success', BookmarkIcon],
  job_invitation: ['info', BriefcaseBusinessIcon],
  connection_invitation: ['info', UserPlusIcon],
  interview_scheduled: ['success', CalendarCheckIcon],
  interview_updated: ['warning', CalendarClockIcon],
  interview_reminder: ['info', CalendarClockIcon],
}

/** Thông báo sinh ra từ ProCV Connect (khớp `CONNECT_EVENT_TYPES` ở backend). */
export const CONNECT_NOTIFICATION_EVENTS = new Set(['interview_scheduled', 'interview_updated', 'interview_reminder'])

/** `{ tone, icon }` cho `NotificationListItem` (entities/notification/notification); loại chưa biết dùng mặc định của item. */
export function candidateNotificationVisual(eventType) {
  const [tone, icon] = EVENT_VISUALS[eventType] || ['info']
  return { tone, icon }
}
