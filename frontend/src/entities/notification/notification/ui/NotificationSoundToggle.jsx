import { Volume2Icon, VolumeXIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { useNotificationSound } from '@/shared/lib/incoming-notice'
import { IconButton } from '@/shared/ui/core'

/** Bật/tắt chuông thông báo mới; lựa chọn lưu trên trình duyệt, áp cho mọi tab. */
export default function NotificationSoundToggle() {
  const [on, setOn] = useNotificationSound()
  const label = on ? m.notification_sound_turn_off() : m.notification_sound_turn_on()
  return (
    <IconButton label={label} size="sm" aria-pressed={on} onClick={() => setOn(!on)}>
      {on ? <Volume2Icon aria-hidden /> : <VolumeXIcon aria-hidden />}
    </IconButton>
  )
}
