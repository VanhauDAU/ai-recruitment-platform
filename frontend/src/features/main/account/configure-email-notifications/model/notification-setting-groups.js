import { m } from '@/shared/config/i18n'

// Every switch here has a backend consumer (see CandidateEmailNotificationSettings).

/** Application events: one switch per channel; mandatory rows have none. */
export const APPLICATION_NOTIFICATION_ROWS = [
  {
    key: 'application_received',
    label: 'Nộp hồ sơ thành công',
    description: 'Xác nhận ngay khi bạn ứng tuyển vào một tin.',
    email: 'application_received_email',
    web: 'application_received_web',
  },
  {
    key: 'cv_activity',
    label: 'Nhà tuyển dụng xem hoặc tải CV',
    description: 'Biết khi hồ sơ của bạn đang được quan tâm.',
    email: 'cv_activity_email',
    web: 'cv_activity_web',
  },
  {
    key: 'employer_invitation',
    label: 'Lời mời ứng tuyển từ nhà tuyển dụng',
    description: 'Khi nhà tuyển dụng lưu hồ sơ của bạn và mời bạn ứng tuyển vị trí mới.',
    email: 'employer_invitation_email',
    web: 'employer_invitation_web',
  },
  {
    key: 'connect_message',
    get label() { return m.candidate_notify_connect_title() },
    get description() { return m.candidate_notify_connect_desc() },
    email: 'connect_message_email',
  },
  {
    key: 'decisions',
    label: 'Kết quả xử lý hồ sơ',
    description: 'Phù hợp, mời phỏng vấn, trúng tuyển hoặc chưa phù hợp. Đây là thông tin bắt buộc nên luôn được gửi.',
    mandatory: true,
  },
]

export const SIMILAR_JOBS_SETTING = {
  key: 'similar_jobs_in_application_email',
  label: 'Kèm gợi ý việc làm tương tự trong email xác nhận',
  dependsOn: 'application_received_email',
}

export const JOB_EMAIL_SETTINGS = [
  { key: 'configured_job_alerts', label: 'Việc làm theo thông báo bạn đã tạo' },
  { key: 'suitable_job_recommendations', label: 'Việc làm phù hợp với hồ sơ của bạn' },
  { key: 'followed_company_jobs', label: 'Việc làm mới từ công ty đang theo dõi' },
]

/** Tên công tắc cho aria-label và thông báo đã lưu. */
export function settingLabel(field) {
  for (const row of APPLICATION_NOTIFICATION_ROWS) {
    if (row.email === field) return `Email: ${row.label}`
    if (row.web === field) return `Trên web: ${row.label}`
  }
  if (field === SIMILAR_JOBS_SETTING.key) return SIMILAR_JOBS_SETTING.label
  return JOB_EMAIL_SETTINGS.find((item) => item.key === field)?.label ?? field
}
