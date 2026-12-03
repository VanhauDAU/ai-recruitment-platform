import { MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { findActiveAccountItem } from '@/entities/account/account'
import AccountSidebar from './ui/AccountSidebar'
import AccountProfileCard from './ui/AccountProfileCard'
import { Sheet } from '@/shared/ui/core'

/**
 * Layout 2 cột dùng chung cho cụm trang tài khoản ứng viên (/tai-khoan/...):
 * - Trái (3/12): thẻ tài khoản gọn + công tắc gợi ý việc làm (AccountProfileCard),
 *   bên dưới là danh mục trang — accordion mở 1 nhóm/lần (AccountSidebar).
 * - Phải (9/12): nội dung từng trang qua <Outlet /> — mỗi trang một file riêng.
 * Mobile: thẻ tài khoản ở trên, danh mục thu vào Drawer (nút "Danh mục").
 * Route con + tiêu đề sinh từ public config của account — một nguồn duy nhất.
 */
export default function CandidateAccountLayout() {
  const { pathname } = useLocation()
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false)
  const activeItem = findActiveAccountItem(pathname)

  return (
    <div className="min-h-full bg-[#f7f9fc]">
      <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-4 sm:py-6">
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
          <div className="flex flex-col gap-3 lg:sticky lg:top-20 lg:col-span-3 lg:gap-4">
            <AccountProfileCard />
            <div className="hidden lg:block">
              <AccountSidebar />
            </div>
            {/* Nút mở danh mục — chỉ hiện trên mobile/tablet */}
            <button
              type="button"
              onClick={() => setMenuDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] lg:hidden"
            >
              <MenuIcon />
              {activeItem?.label || 'Danh mục tài khoản'}
            </button>
          </div>

          <main className="mt-3 min-w-0 lg:col-span-9 lg:mt-0">
            <Outlet />
          </main>
        </div>
      </div>

      <Sheet
          title="Danh mục tài khoản"
          side="left"
          closePlacement="start"
          open={menuDrawerOpen}
          onClose={() => setMenuDrawerOpen(false)}
          className="[--ds-sheet-width:320px]"
          bodyClassName="!p-3"
        >
        <AccountSidebar onNavigate={() => setMenuDrawerOpen(false)} />
      </Sheet>
    </div>
  )
}
