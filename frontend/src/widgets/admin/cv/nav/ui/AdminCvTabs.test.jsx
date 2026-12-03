import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import AdminCvTabs from './AdminCvTabs'

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="*" element={<AdminCvTabs />} />
    </Routes>
  </MemoryRouter>,
)

describe('AdminCvTabs', () => {
  it('lists every CV admin page and marks the parent tab on detail pages', () => {
    renderAt('/quan-tri/cv/mau-cv/tpl_1')

    const tabs = screen.getByRole('tablist', { name: 'Các trang Mẫu CV' })
    expect(tabs).toHaveTextContent('Tổng quanMẫu CVNội dung theo vị tríThư việnCV ứng viên')
    expect(screen.getByRole('tab', { name: 'Mẫu CV' })).toHaveAttribute('aria-selected', 'true')
  })

  it('navigates to the page of the chosen tab', () => {
    renderAt('/quan-tri/cv/tong-quan')

    fireEvent.click(screen.getByRole('tab', { name: 'Thư viện' }))
    expect(screen.getByRole('tab', { name: 'Thư viện' })).toHaveAttribute('aria-selected', 'true')
  })
})
