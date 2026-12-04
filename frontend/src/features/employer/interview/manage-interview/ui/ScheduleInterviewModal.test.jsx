import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import ScheduleInterviewModal from './ScheduleInterviewModal'

const api = vi.hoisted(() => ({
  scheduleApplicationInterview: vi.fn(),
  updateInterview: vi.fn(),
  getInterviewers: vi.fn(),
  getInterviewConflicts: vi.fn(),
}))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

function renderModal(props) {
  const onClose = vi.fn()
  render(withQueryClient(
    <MemoryRouter>
      <ScheduleInterviewModal target={{ application: 'app_1' }} candidateName="Nguyễn An" jobTitle="Backend" onClose={onClose} {...props} />
    </MemoryRouter>,
  ))
  return { onClose }
}

// Ngày 15 của tháng sau: luôn ở tương lai, qua đúng lịch của DatePicker.
async function pickNextMonthDay(user) {
  await user.click(screen.getByLabelText('Ngày'))
  // Lịch tải lười cùng react-day-picker: lần đầu chậm hơn mặc định 1 giây.
  await screen.findByRole('grid', {}, { timeout: 5000 })
  await user.click(screen.getByRole('button', { name: /next month|tháng sau|tháng tiếp/i }))
  const day = within(await screen.findByRole('grid')).getAllByRole('button').find((button) => button.textContent === '15')
  await user.click(day)
}

describe('ScheduleInterviewModal', () => {
  beforeEach(() => {
    api.scheduleApplicationInterview.mockReset().mockResolvedValue({ public_id: 'itv_1', conversation_public_id: 'cnv_1' })
    api.updateInterview.mockReset().mockResolvedValue({ public_id: 'itv_1' })
    api.getInterviewers.mockReset().mockResolvedValue([
      { public_id: '1002', name: 'Lan', eligible: true },
      { public_id: '1003', name: 'Mai', eligible: false },
    ])
    api.getInterviewConflicts.mockReset().mockResolvedValue([])
  })

  it('sends the proposal for the application with the chosen interviewer', async () => {
    const user = userEvent.setup()
    const { onClose } = renderModal({ roundNumber: 2 })

    expect(screen.getByPlaceholderText('Vòng 2')).toBeInTheDocument()
    await pickNextMonthDay(user)
    fireEvent.change(screen.getByLabelText('Giờ bắt đầu'), { target: { value: '10:30' } })
    await user.type(screen.getByLabelText('Địa điểm'), 'Tầng 5')
    // Bộ chọn đồng nghiệp đóng sẵn; mở ra mới thấy danh sách.
    expect(screen.queryByLabelText('Lan')).toBeNull()
    await user.click(await screen.findByRole('button', { name: /Chọn đồng nghiệp \(2 người\)/ }))
    await user.click(screen.getByLabelText('Lan'))
    expect(screen.getByLabelText('Mai')).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Lan/, expanded: true })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gửi lịch hẹn' }))

    await waitFor(() => expect(api.scheduleApplicationInterview).toHaveBeenCalledWith(expect.objectContaining({
      application: 'app_1',
      mode: 'onsite',
      location: 'Tầng 5',
      interviewers: ['1002'],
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
      previous: { public_id: 'itv_2', duration_minutes: 30, mode: 'online', meeting_url: 'https://meet.example.com/a', interviewers: [] },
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
        interviewers: [],
      },
    })

    expect(screen.getByLabelText('Ngày')).toBeDisabled()
    // Hộp thoại đưa focus vào trong sau một nhịp; chờ xong rồi mới gõ.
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
