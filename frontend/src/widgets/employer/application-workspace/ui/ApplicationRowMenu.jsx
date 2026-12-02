import { MoreOutlined } from '@ant-design/icons'
import { Button, Dropdown } from 'antd'
import { RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'

/**
 * Menu ⋯ của một hồ sơ (dòng bảng, thẻ Kanban): xem chi tiết, chuyển sang một trạng thái
 * hợp lệ, nhắn tin, đặt lịch phỏng vấn (mở thẳng form; đã có lịch thì mở tab Phỏng vấn).
 * Lưu kho/chặn/xóa nằm trong drawer chi tiết.
 */
export default function ApplicationRowMenu({ application, candidateName, onOpen, onDecide, onSchedule }) {
  const start = useStartConversation('employer')
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const canMessage = connectEnabled && !['withdrawn', 'rejected'].includes(application.status) && !application.candidate_blocked
  const decisions = application.available_decisions || []
  const items = [
    { key: 'open', label: m.employer_workspace_app_open_detail() },
    {
      key: 'move',
      label: m.employer_workspace_app_move_to(),
      disabled: !decisions.length,
      children: decisions.map((status) => ({ key: `move:${status}`, label: RECRUITER_APPLICATION_STATUS_LABELS[status] })),
    },
    canMessage && { key: 'message', label: m.connect_message_action() },
    canMessage && {
      key: 'interview',
      label: application.next_interview || !onSchedule ? m.interview_view_schedule() : m.interview_schedule(),
    },
  ].filter(Boolean)

  function onClick({ key, domEvent }) {
    domEvent.stopPropagation()
    if (key === 'open') onOpen('info')
    else if (key === 'interview') {
      if (application.next_interview || !onSchedule) onOpen('interviews')
      else onSchedule()
    }
    else if (key === 'message') start.mutate({ application: application.public_id })
    else if (key.startsWith('move:')) onDecide(key.slice(5))
  }

  return (
    <Dropdown trigger={['click']} placement="bottomRight" menu={{ items, onClick }}>
      <Button
        type="text"
        size="small"
        icon={<MoreOutlined />}
        loading={start.isPending}
        aria-label={m.employer_workspace_app_row_actions({ name: candidateName })}
        onClick={(event) => event.stopPropagation()}
      />
    </Dropdown>
  )
}
