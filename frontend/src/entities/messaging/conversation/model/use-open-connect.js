import { useNavigate } from 'react-router'
import { connectPath, connectTarget } from '../lib/connect-paths'

/**
 * Mở hộp thư của `portal` (có thể kèm một hội thoại) theo `connectTarget`. Trình duyệt chặn
 * cửa sổ mới (mở sau khi chờ API quá lâu) thì mở ngay trong tab hiện tại.
 */
export function useOpenConnect(portal) {
  const navigate = useNavigate()
  return (conversationId = '') => {
    const path = connectPath(portal, conversationId)
    const target = connectTarget(portal)
    if (!target || !window.open(path, target)) navigate(path)
  }
}
