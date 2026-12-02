import { ChevronLeftIcon, ChevronRightIcon, XIcon } from 'lucide-react'
import { ANNOUNCEMENT_DISMISS_MODES } from '@/entities/content/announcement'
import { m } from '@/shared/config/i18n'

/**
 * Nút trước/sau (khi có nhiều thông báo) và nút ẩn của dải. Nút thường thay vì Button core:
 * dải nằm trong bundle đầu của trang ứng viên và mang màu của từng thông báo.
 * `dismissMode` null khi thông báo bị khóa không cho ẩn.
 */
export default function AnnouncementControls({ position, count, dismissMode, onMove, onDismiss }) {
  return (
    <div className="announcement-strip__controls">
      {count > 1 && (
        <>
          <button type="button" className="announcement-strip__button" aria-label={m.common_announcement_previous()} onClick={() => onMove(-1)}>
            <ChevronLeftIcon aria-hidden />
          </button>
          <span className="announcement-strip__position" aria-hidden>{`${position + 1}/${count}`}</span>
          <button type="button" className="announcement-strip__button" aria-label={m.common_announcement_next()} onClick={() => onMove(1)}>
            <ChevronRightIcon aria-hidden />
          </button>
        </>
      )}
      {dismissMode && (
        <button
          type="button"
          className="announcement-strip__button"
          aria-label={dismissMode === ANNOUNCEMENT_DISMISS_MODES.SNOOZE ? m.common_announcement_snooze() : m.common_announcement_close()}
          onClick={onDismiss}
        >
          <XIcon aria-hidden />
        </button>
      )}
    </div>
  )
}
