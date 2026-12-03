import { lazy } from 'react'

export { default as AdminBrand } from './ui/AdminBrand'
export { default as AdminAccountMenu } from './ui/AdminAccountMenu'
export { default as AdminCreateMenu } from './ui/AdminCreateMenu'
export { default as AdminQueueBell } from './ui/AdminQueueBell'
export { default as AdminSearchButton } from './ui/AdminSearchButton'
export { useAdminCommandPalette } from './model/use-admin-command-palette'
export { useAdminQueueRealtime } from './model/use-admin-queue-realtime'

// Bảng lệnh chỉ tải khi mở lần đầu (⌘K hoặc nút tìm trang).
export const AdminCommandPalette = lazy(() => import('./ui/AdminCommandPalette'))
