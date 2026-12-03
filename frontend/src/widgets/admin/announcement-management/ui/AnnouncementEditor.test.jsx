import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_SURFACES,
} from '@/entities/content/announcement'
import { useAppForm } from '@/shared/lib/forms'
import AnnouncementCtaFields from './AnnouncementCtaFields'
import AnnouncementEditor from './AnnouncementEditor'
import { PreviewStep, TargetStep } from './AnnouncementEditorSteps'

function Harness({ values, children }) {
  const form = useAppForm({ defaultValues: values })
  return <FormProvider {...form}>{children}</FormProvider>
}

const TARGET_VALUES = {
  auth_audiences: [ANNOUNCEMENT_AUDIENCES.GUEST],
  exclude_path_prefixes: [],
  include_path_prefixes: [],
  roles: [],
  surfaces: [ANNOUNCEMENT_SURFACES.CANDIDATE],
}

describe('AnnouncementEditor', () => {
  it('previews content preserved from a previous editor step', () => {
    render(
      <Harness
        values={{
          animation: 'slide',
          display_seconds: 6,
          kind: 'maintenance',
          message_vi: 'Hệ thống sẽ bảo trì lúc 22 giờ.',
          priority: 80,
          surfaces: [ANNOUNCEMENT_SURFACES.CANDIDATE],
        }}
      >
        <PreviewStep announcements={[]} />
      </Harness>,
    )

    const preview = screen.getByRole('region', { name: 'Xem trước thông báo' })
    expect(preview).toHaveTextContent('Hệ thống sẽ bảo trì lúc 22 giờ.')
    expect(preview).not.toHaveTextContent('Nội dung thông báo sẽ xuất hiện tại đây.')
    expect(screen.getByRole('region', { name: 'Mô phỏng ưu tiên' })).toBeInTheDocument()
  })

  it('connects both discoverable route selectors to the form', () => {
    render(<Harness values={TARGET_VALUES}><TargetStep /></Harness>)

    expect(screen.getByRole('combobox', { name: 'Chỉ hiển thị tại các nhóm trang' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Không hiển thị tại các nhóm trang' })).toBeInTheDocument()
  })

  it('warns when a guest-facing cross-portal CTA requires login', () => {
    render(
      <Harness
        values={{
          ...TARGET_VALUES,
          cta_label_vi: 'Đăng tin',
          cta_mode: 'internal',
          cta_url: '/tuyendung/app/tin-tuyen-dung/tao-moi',
        }}
      >
        <AnnouncementCtaFields />
      </Harness>,
    )

    expect(screen.getByText(/Một phần người xem sẽ phải đăng nhập/)).toBeInTheDocument()
    expect(screen.getByText(/CTA sẽ mở sang cổng khác/)).toBeInTheDocument()
  })

  it('validates the current step before moving on and keeps typed values', async () => {
    const user = userEvent.setup()
    render(<AnnouncementEditor open onClose={vi.fn()} onSubmit={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByText('Nhập tên vận hành.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Tên vận hành' }), 'Bảo trì 02/08')
    await user.type(screen.getByRole('textbox', { name: 'Nội dung tiếng Việt' }), 'Hệ thống bảo trì.')
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByText('Trang trong hệ thống')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quay lại' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Tên vận hành' })).toHaveValue('Bảo trì 02/08'))
  })
})
