import { Drawer, Grid } from 'antd'
import { m } from '@/shared/config/i18n'
import ApplicationMatchDetail from './ApplicationMatchDetail'

/** Mức phù hợp của một hồ sơ trong drawer riêng (dùng ở trang tin và chiến dịch). */
export default function ApplicationMatchDrawer({ application, onClose }) {
  const wide = Grid.useBreakpoint().md
  const name = application.candidate_name || application.candidate_email || ''

  return (
    <Drawer
      open
      onClose={onClose}
      placement={wide ? 'right' : 'bottom'}
      size={wide ? 520 : '92%'}
      title={m.employer_workspace_match_title({ name })}
    >
      <ApplicationMatchDetail application={application} />
    </Drawer>
  )
}
