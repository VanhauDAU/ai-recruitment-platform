import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BannerFormSheet from './BannerFormSheet'

const mocks = vi.hoisted(() => ({
  uploadAdminBannerImage: vi.fn(),
  cropToFile: vi.fn(),
}))

vi.mock('@/entities/content/banner', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadAdminBannerImage: mocks.uploadAdminBannerImage,
}))
vi.mock('../model/crop-image', async (importOriginal) => ({ ...(await importOriginal()), cropToFile: mocks.cropToFile }))
// jsdom không tải ảnh: giả lập Cropper báo vùng chọn ngay khi hiện.
vi.mock('react-easy-crop', async () => {
  const { useEffect } = await import('react')
  return {
    default: function FakeCropper({ aspect, onCropComplete }) {
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- chỉ báo vùng chọn một lần như khi ảnh tải xong.
      useEffect(() => onCropComplete({}, { x: 0, y: 0, width: 1000, height: 1000 / aspect }), [])
      return <div data-testid="cropper" data-aspect={aspect} />
    },
  }
})

function renderSheet(banner) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BannerFormSheet banner={banner} onClose={vi.fn()} onSaved={vi.fn()} renderPreview={() => null} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function chooseImage() {
  const input = document.querySelector('input[type="file"]')
  const file = new File(['png'], 'bcons.png', { type: 'image/png' })
  fireEvent.change(input, { target: { files: [file] } })
  return file
}

describe('BannerFormSheet image upload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:source')
    globalThis.URL.revokeObjectURL = vi.fn()
    mocks.cropToFile.mockResolvedValue(new File(['webp'], 'bcons.webp', { type: 'image/webp' }))
    mocks.uploadAdminBannerImage.mockResolvedValue({ path: 'site/banners/a.webp', url: '/media/a.webp' })
  })

  it('crops a new homepage image slide to 8:3 and uploads it with its real kind', async () => {
    renderSheet({ placement: 'home_hero' })
    chooseImage()

    expect(await screen.findByTestId('cropper')).toHaveAttribute('data-aspect', String(8 / 3))
    fireEvent.click(screen.getByRole('button', { name: 'Cắt và tải lên' }))

    await waitFor(() => expect(mocks.uploadAdminBannerImage).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'bcons.webp' }),
      { placement: 'home_hero', kind: 'image' },
    ))
    expect(mocks.cropToFile).toHaveBeenCalledWith('blob:source', expect.objectContaining({ width: 1000 }), expect.objectContaining({ width: 1600, aspect: 8 / 3 }))
  })

  it('keeps employer dashboard banners to image + link and crops them to 7:3', async () => {
    renderSheet({ placement: 'employer_dashboard' })
    expect(screen.queryByText('Loại slide')).not.toBeInTheDocument()
    expect(screen.queryByText('Chữ trên nút phụ')).not.toBeInTheDocument()
    expect(screen.getByText(/Dùng link đầy đủ https/)).toBeInTheDocument()
    chooseImage()

    expect(await screen.findByTestId('cropper')).toHaveAttribute('data-aspect', String(7 / 3))
    fireEvent.click(screen.getByRole('button', { name: 'Cắt và tải lên' }))

    await waitFor(() => expect(mocks.uploadAdminBannerImage).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'bcons.webp' }),
      { placement: 'employer_dashboard', kind: 'image' },
    ))
    expect(mocks.cropToFile).toHaveBeenCalledWith('blob:source', expect.anything(), expect.objectContaining({ width: 1400, aspect: 7 / 3 }))
  })

  it('uploads images of other placements without cropping', async () => {
    renderSheet({ placement: 'blog_sidebar' })
    const file = chooseImage()
    await waitFor(() => expect(mocks.uploadAdminBannerImage).toHaveBeenCalledWith(file, { placement: 'blog_sidebar', kind: 'promo' }))
    expect(screen.queryByTestId('cropper')).not.toBeInTheDocument()
  })
})
