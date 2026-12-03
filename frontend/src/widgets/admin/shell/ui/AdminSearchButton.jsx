import { SearchIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import './admin-shell.css'

const SHORTCUT = typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

/** Ô "Tìm trang…" trên thanh trên, mở bảng lệnh; màn hẹp chỉ còn icon. */
export default function AdminSearchButton({ onClick }) {
  return (
    <button type="button" className="admin-search" onClick={onClick} aria-label={m.admin_shell_search_shortcut({ shortcut: SHORTCUT })}>
      <SearchIcon aria-hidden />
      <span className="admin-search__label">{m.admin_nav_search_open()}</span>
      <kbd>{SHORTCUT}</kbd>
    </button>
  )
}
