import { BellIcon, BriefcaseBusinessIcon, MenuIcon, MessageCircleIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'

/**
 * Các tab của ProCV Connect trên điện thoại; `chats` là mặc định (không ghi vào URL).
 * `solid`: icon tô đặc khi đang mở (hình kín); icon nhiều nét chỉ đậm màu.
 */
export const CONNECT_TABS = [
  { key: 'chats', icon: MessageCircleIcon, solid: true, label: () => m.connect_tab_chats() },
  { key: 'jobs', icon: BriefcaseBusinessIcon, label: () => m.connect_tab_jobs() },
  { key: 'notifications', icon: BellIcon, solid: true, label: () => m.candidate_notifications_title() },
  { key: 'menu', icon: MenuIcon, label: () => m.connect_tab_menu() },
]
