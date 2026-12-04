import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSharedCvFile, getUploadedCvFile } from '../api/cv.api'
import UploadedCvPages from './UploadedCvPages'

vi.mock('../api/cv.api', () => ({ getUploadedCvFile: vi.fn(), getSharedCvFile: vi.fn() }))
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '/pdf.worker.js' }))
const { getDocument } = vi.hoisted(() => ({ getDocument: vi.fn() }))
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({ GlobalWorkerOptions: {}, getDocument }))

// Trang A4 ngang 600 × cao 800 ở tỉ lệ 1.
const page = {
  getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
  render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
}

function renderPages(props = { publicId: 'cv_1' }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <UploadedCvPages title="CV của tôi" {...props} />
    </QueryClientProvider>,
  )
}

describe('UploadedCvPages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    // Khung xem rộng 320px như điện thoại.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
    getUploadedCvFile.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
    getSharedCvFile.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
    getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 2, getPage: async () => page, loadingTask: { destroy: vi.fn() } }) })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('fits every page to the frame width, then zooms and fits again', async () => {
    renderPages()

    await waitFor(() => expect(document.querySelectorAll('.cv-pages__page')).toHaveLength(2))
    const first = () => document.querySelector('.cv-pages__page')
    expect(first().style.width).toBe('320px')
    await waitFor(() => expect(page.render).toHaveBeenCalled())

    fireEvent.click(screen.getByRole('button', { name: 'Phóng to' }))
    expect(first().style.width).toBe('400px')
    expect(screen.getByText('125%')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Vừa khung' }))
    expect(first().style.width).toBe('320px')
    expect(screen.getByRole('button', { name: 'Thu nhỏ' })).toBeDisabled()
  })

  it('reads the shared file for a share link and names the frame', async () => {
    renderPages({ shareToken: 'tok_1' })

    expect(screen.getByRole('region', { name: 'CV của tôi' })).toBeInTheDocument()
    await waitFor(() => expect(document.querySelectorAll('.cv-pages__page')).toHaveLength(2))
    expect(getSharedCvFile).toHaveBeenCalledWith('tok_1')
    expect(getUploadedCvFile).not.toHaveBeenCalled()
  })

  it('shows the failure note when the file cannot be read as a PDF', async () => {
    getDocument.mockImplementation(() => ({ promise: Promise.reject(new Error('bad pdf')) }))
    renderPages()

    expect(await screen.findByText('Không thể hiển thị tệp CV')).toBeInTheDocument()
  })
})
