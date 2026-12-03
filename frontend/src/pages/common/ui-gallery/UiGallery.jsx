import { useLayoutEffect, useState } from 'react'
import '@/shared/ui/theme/workspace-utilities.css'
import { Segmented } from '@/shared/ui/core'
import BasicsSection from './BasicsSection'
import DataSection from './DataSection'
import FormsSection from './FormsSection'
import OverlaySection from './OverlaySection'

const NAV = [
  ['buttons', 'Nút'], ['feedback', 'Trạng thái'], ['display', 'Hiển thị'], ['data', 'Trang danh sách'], ['cards', 'Bảng hẹp'],
  ['tabs', 'Tab'], ['form', 'Form'], ['inputs', 'Ô nhập'], ['select', 'Chọn'], ['choices', 'Lựa chọn'], ['overlays', 'Lớp nổi'],
]

/** Trang xem mẫu design system (ADR-0036), chỉ đăng ký route khi chạy dev. */
export default function UiGallery() {
  // Xem component theo skin mặc định (NTD, quản trị) hoặc skin ứng viên.
  const [skin, setSkin] = useState('default')
  useLayoutEffect(() => {
    const root = document.documentElement
    if (skin === 'candidate') root.dataset.skin = 'candidate'
    else delete root.dataset.skin
    return () => { delete root.dataset.skin }
  }, [skin])
  return (
    <div className="min-h-dvh bg-canvas text-fg" style={{ fontFamily: 'var(--ds-font)' }}>
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
          <strong className="text-[15px]">ProCV UI</strong>
          <nav aria-label="Mục" className="flex flex-wrap gap-1 text-[13px]">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="rounded-md px-2 py-1 text-fg-muted hover:bg-subtle hover:text-fg">{label}</a>
            ))}
          </nav>
          <Segmented
            className="ml-auto"
            aria-label="Skin"
            value={skin}
            onChange={setSkin}
            options={[{ value: 'default', label: 'Mặc định' }, { value: 'candidate', label: 'Ứng viên' }]}
          />
        </div>
      </header>
      <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 md:px-6">
        <BasicsSection />
        <DataSection />
        <FormsSection />
        <OverlaySection />
      </main>
    </div>
  )
}
