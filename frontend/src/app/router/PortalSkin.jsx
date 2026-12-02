import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { getCurrentPortal } from '@/shared/config/portals'

/**
 * Gắn skin của cổng lên <html> theo route hiện tại: cổng ứng viên giữ dáng giao diện riêng
 * (`shared/ui/theme/candidate-skin.css`), cổng NTD/quản trị dùng token mặc định. Trang
 * `/__ui` tự chọn skin để xem cả hai.
 */
export default function PortalSkin() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    if (pathname === '/__ui') return undefined
    const root = document.documentElement
    if (getCurrentPortal() === 'main') root.dataset.skin = 'candidate'
    else delete root.dataset.skin
    return undefined
  }, [pathname])
  return null
}
