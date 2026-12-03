import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import DocumentImageViewer from './DocumentImageViewer'

describe('DocumentImageViewer', () => {
  it('zooms, resets and fits the document with accessible controls', async () => {
    const user = userEvent.setup()
    render(
      <DocumentImageViewer
        src="blob:http://localhost/document"
        alt="Giấy đăng ký doanh nghiệp"
        onError={vi.fn()}
      />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Vừa khung')

    await user.click(screen.getByRole('button', { name: 'Phóng to giấy tờ' }))
    expect(screen.getByRole('status')).toHaveTextContent('125%')

    await user.click(screen.getByRole('button', {
      name: 'Hiển thị giấy tờ ở mức 100 phần trăm',
    }))
    expect(screen.getByRole('status')).toHaveTextContent('100%')

    await user.click(screen.getByRole('button', {
      name: 'Đưa toàn bộ giấy tờ vừa khung xem',
    }))
    expect(screen.getByRole('status')).toHaveTextContent('Vừa khung')
  })

  it('supports keyboard zoom shortcuts from the document canvas', async () => {
    const user = userEvent.setup()
    render(
      <DocumentImageViewer
        src="blob:http://localhost/document"
        alt="Giấy ủy quyền"
        onError={vi.fn()}
      />,
    )

    const canvas = screen.getByRole('region', { name: /Vùng xem Giấy ủy quyền/ })
    canvas.focus()
    await user.keyboard('+')
    expect(screen.getByRole('status')).toHaveTextContent('125%')

    await user.keyboard('-')
    expect(screen.getByRole('status')).toHaveTextContent('100%')
  })

  it('rotates the image and swaps the scroll frame to the rotated size', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback) { this.callback = callback }
      observe() { this.callback([{ contentRect: { width: 400, height: 400 } }]) }
      disconnect() {}
    })
    render(<DocumentImageViewer src="blob:http://localhost/document" alt="Giấy phép" onError={vi.fn()} />)
    const image = screen.getByRole('img', { name: 'Giấy phép' })
    Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 400 } })
    fireEvent.load(image)
    // Vừa khung: ảnh 800×400 thu còn 400×200.
    expect(image.parentElement).toHaveStyle({ width: '400px', height: '200px' })

    await user.click(screen.getByRole('button', { name: 'Xoay giấy tờ 90 độ' }))
    expect(image.parentElement).toHaveStyle({ width: '200px', height: '400px' })
    expect(image.style.transform).toContain('rotate(90deg)')
    vi.unstubAllGlobals()
  })
})
