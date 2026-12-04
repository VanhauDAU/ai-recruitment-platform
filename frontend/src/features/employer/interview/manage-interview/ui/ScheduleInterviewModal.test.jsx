import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import ScheduleInterviewModal from './ScheduleInterviewModal'

const api = vi.hoisted(() => ({
  scheduleApplicationInterview: vi.fn(),
  updateInterview: vi.fn(),
  getInterviewConflicts: vi.fn(),
}))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/application/application/api/application.api', async (importOriginal) => ({
  ...(await importOriginal()),
  getReviewContacts: vi.fn().mockResolvedValue([]),
}))

function renderModal(props) {
  const onClose = vi.fn()
  render(withQueryClient(
    <MemoryRouter>
      <ScheduleInterviewModal target={{ application: 'app_1' }} candidateName="Nguyễn An" jobTitle="Backend" onClose={onClose} {...props} />
    </MemoryRouter>,
  ))
  return { onClose }
}

async function pickNextMonthDay(user) {
  await user.click(screen.getByLabelText('Ngày'))
  await screen.findByRole('grid', {}, { timeout: 5000 })
  await user.click(screen.getByRole('button', { name: /next month|tháng sau|tháng tiếp/i }))
  const day = within(await screen.findByRole('grid')).getAllByRole('button').find((button) => button.textContent === '15')
  await user.click(day)
}

describe('ScheduleInterviewModal', () => {
  beforeEach(() => {
    api.scheduleApplicationInterview.mockReset().mockResolvedValue({ public_id: 'itv_1', conversation_public_id: 'cnv_1' })
    api.updateInterview.mockReset().mockResolvedValue({ public_id: 'itv_1' })
    api.getInterviewConflicts.mockReset().mockResolvedValue([])
  })

  it('sends the proposal for the application with a reviewer whose email typo is fixed first', async () => {
    const user = userEvent.setup()
    const { onClose } = renderModal({ roundNumber: 2 })

    expect(screen.queryByPlaceholderText('Vòng 2')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm tên vòng, ghi chú', expanded: false }))
    expect(screen.getByPlaceholderText('Vòng 2')).toBeInTheDocument()
    await pickNextMonthDay(user)
    fireEvent.change(screen.getByLabelText('Giờ bắt đầu'), { target: { value: '10:30' } })
    await user.type(screen.getByLabelText('Địa điểm'), 'Tầng 5')
    await user.click(screen.getByRole('button', { name: 'Thêm người chấm' }))
    await user.type(screen.getByLabelText('Tên người chấm 1'), 'Sếp C')
    await user.type(screen.getByLabelText('Email người chấm 1'), 'sep.c@gmial.com')
    await user.click(screen.getByRole('button', { name: 'Gửi lịch hẹn' }))
    expect(api.scheduleApplicationInterview).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'sep.c@gmail.com' }))
    await user.click(screen.getByRole('button', { name: 'Gửi lịch hẹn' }))

    await waitFor(() => expect(api.scheduleApplicationInterview).toHaveBeenCalledWith(expect.objectContaining({
      application: 'app_1',
      mode: 'onsite',
      location: 'Tầng 5',
      reviewers: [{ name: 'Sếp C', email: 'sep.c@gmail.com' }],
      duration_minutes: 60,
    })))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('asks for the time before sending and offers to move the status only', async () => {
    const user = userEvent.setup()
    const onStatusOnly = vi.fn()
    renderModal({ onStatusOnly })

    await user.click(screen.getByRole('button', { name: 'Gửi lịch hẹn' }))
    expect(screen.getByText('Chọn ngày và giờ phỏng vấn.')).toBeInTheDocument()
    expect(api.scheduleApplicationInterview).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Chỉ chuyển trạng thái, đặt lịch sau' }))
    expect(onStatusOnly).toHaveBeenCalled()
  })

  it('reschedules only the chosen round', async () => {
    const user = userEvent.setup()
    renderModal({
      mode: 'reschedule',
      previous: { public_id: 'itv_2', duration_minutes: 30, mode: 'online', meeting_url: 'https://meet.example.com/a' },
    })

    await pickNextMonthDay(user)
    fireEvent.change(screen.getByLabelText('Giờ bắt đầu'), { target: { value: '09:00' } })
    await user.click(screen.getByRole('button', { name: 'Gửi lịch hẹn' }))

    await waitFor(() => expect(api.scheduleApplicationInterview).toHaveBeenCalledWith(expect.objectContaining({
      application: 'app_1',
      replaces: 'itv_2',
      duration_minutes: 30,
    })))
  })

  it('edits details without touching the locked time', async () => {
    const user = userEvent.setup()
    renderModal({
      mode: 'edit',
      previous: {
        public_id: 'itv_1',
        starts_at: '2026-12-03T03:30:00Z',
        duration_minutes: 60,
        mode: 'online',
        meeting_url: 'https://meet.example.com/a',
      },
    })

    expect(screen.getByLabelText('Ngày')).toBeDisabled()
    await waitFor(() => expect(screen.getByRole('dialog')).toContainElement(document.activeElement))
    const link = screen.getByLabelText('Link họp trực tuyến')
    await user.clear(link)
    await user.type(link, 'https://meet.example.com/b')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() => expect(api.updateInterview).toHaveBeenCalledWith('itv_1', expect.objectContaining({
      meeting_url: 'https://meet.example.com/b',
    })))
  })
})
