import { EllipsisIcon } from 'lucide-react'
import { RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { IconButton, Menu } from '@/shared/ui/core'
import { candidateNameOf, canMessageCandidate } from '../model/application-workspace'

/**
 * Menu ⋯ của một hồ sơ (dòng bảng, thẻ Kanban): xem chi tiết, chuyển sang một trạng thái
 * hợp lệ, nhắn tin, đặt lịch phỏng vấn (mở thẳng form; đã có lịch thì mở tab Phỏng vấn).
 * Lưu kho/chặn/xóa nằm trong Sheet chi tiết.
 */
export default function ApplicationRowMenu({ application, onOpen, onDecide, onSchedule }) {
  const start = useStartConversation('employer')
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const canMessage = canMessageCandidate(application, connectEnabled)
  const decisions = application.available_decisions || []
  const showSchedule = application.next_interview || !onSchedule
  return (
    <Menu
      trigger={(
        <IconButton label={m.employer_workspace_app_row_actions({ name: candidateNameOf(application) })} size="sm" disabled={start.isPending}>
          <EllipsisIcon aria-hidden />
        </IconButton>
      )}
      items={[
        { key: 'open', label: m.employer_workspace_app_open_detail(), onSelect: () => onOpen('info') },
        decisions.length > 0 && {
          type: 'group',
          key: 'move',
          label: m.employer_workspace_app_move_to(),
          items: decisions.map((status) => ({
            key: status,
            label: RECRUITER_APPLICATION_STATUS_LABELS[status],
            onSelect: () => onDecide(status),
          })),
        },
        canMessage && { type: 'separator', key: 'contact' },
        canMessage && {
          key: 'message',
          label: m.connect_message_action(),
          onSelect: () => start.mutate({ application: application.public_id }),
        },
        canMessage && {
          key: 'interview',
          label: showSchedule ? m.interview_view_schedule() : m.interview_schedule(),
          onSelect: () => (showSchedule ? onOpen('interviews') : onSchedule()),
        },
      ]}
    />
  )
}
