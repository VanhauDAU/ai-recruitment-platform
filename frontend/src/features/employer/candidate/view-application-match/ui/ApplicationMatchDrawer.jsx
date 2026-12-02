import { m } from '@/shared/config/i18n'
import { Sheet } from '@/shared/ui/core'
import ApplicationMatchDetail from './ApplicationMatchDetail'

/** Mức phù hợp của một hồ sơ trên Sheet riêng (dùng ở trang tin và chiến dịch). */
export default function ApplicationMatchDrawer({ application, onClose }) {
  const name = application.candidate_name || application.candidate_email || ''
  return (
    <Sheet open size="md" onClose={onClose} title={m.employer_workspace_match_title({ name })}>
      <ApplicationMatchDetail application={application} />
    </Sheet>
  )
}
