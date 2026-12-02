import { MessageCircleIcon } from 'lucide-react'
import { useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Button } from '@/shared/ui/core'
import { canMessageCandidate } from '../model/application-workspace'

/**
 * Mở (hoặc mở lại) hội thoại ProCV Connect của hồ sơ đang xem. Ẩn khi admin tắt
 * tính năng, ứng viên đã rút CV, hồ sơ Không phù hợp hoặc ứng viên đang bị công ty chặn
 * (máy chủ cũng từ chối). Các prop còn lại (variant, block…) đi vào nút.
 */
export default function MessageCandidateButton({ application, ...buttonProps }) {
  const start = useStartConversation('employer')
  const enabled = useSiteSettings().settings.connect_enabled === true
  if (!canMessageCandidate(application, enabled)) return null
  return (
    <Button
      icon={<MessageCircleIcon aria-hidden />}
      loading={start.isPending}
      onClick={() => start.mutate({ application: application.public_id })}
      {...buttonProps}
    >
      {m.connect_message_action()}
    </Button>
  )
}
