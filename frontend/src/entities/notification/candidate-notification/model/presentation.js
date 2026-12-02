const EVENT_TONES = {
  application_shortlisted: 'success',
  application_interviewed: 'success',
  application_accepted: 'success',
  application_rejected: 'warning',
}

/** Thông báo sinh ra từ ProCV Connect (khớp `CONNECT_EVENT_TYPES` ở backend). */
export const CONNECT_NOTIFICATION_EVENTS = new Set(['interview_scheduled', 'interview_updated', 'interview_reminder'])

/** Tone of `NotificationListItem`; views and downloads stay informational. */
export function candidateNotificationTone(eventType) {
  return EVENT_TONES[eventType] || 'info'
}
