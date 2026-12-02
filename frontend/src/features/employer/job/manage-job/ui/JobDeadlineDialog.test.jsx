import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import JobDeadlineDialog from './JobDeadlineDialog'

const mocks = vi.hoisted(() => ({ reopenEmployerJob: vi.fn(), extendEmployerJob: vi.fn(), getJobPostingContext: vi.fn() }))

vi.mock('@/entities/job/job', async (importOriginal) => ({ ...await importOriginal(), ...mocks }))
vi.mock('@/shared/lib/toast', () => ({ message: { error: vi.fn(), success: vi.fn() } }))

const JOB = { public_id: 'jb_1', deadline: '2099-01-10' }

describe('JobDeadlineDialog', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getJobPostingContext.mockResolvedValue({
      max_deadline_days: 30000,
      max_public_lifetime_days: 30000,
      responsibility_statement: { version: '2026-11', text: 'Tôi cam kết tin là thật.' },
    })
    mocks.reopenEmployerJob.mockResolvedValue({})
  })

  it('reopens a closed job only with the accepted commitment version', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(withQueryClient(<JobDeadlineDialog job={JOB} action="reopen" onClose={onClose} />))
    const dialog = await screen.findByRole('dialog', { name: 'Mở lại tin tuyển dụng' })
    const submit = within(dialog).getByRole('button', { name: 'Mở lại tin' })
    await waitFor(() => expect(submit).toBeEnabled())

    await user.click(submit)
    expect(await within(dialog).findByText('Xác nhận cam kết trước khi mở lại tin.')).toBeInTheDocument()
    expect(mocks.reopenEmployerJob).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(submit)
    await waitFor(() => expect(mocks.reopenEmployerJob).toHaveBeenCalledWith('jb_1', '2099-01-10', '2026-11'))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('refuses to extend to a date that is not after the current deadline', async () => {
    const user = userEvent.setup()
    render(withQueryClient(<JobDeadlineDialog job={JOB} action="extend" onClose={vi.fn()} />))
    const dialog = await screen.findByRole('dialog', { name: 'Gia hạn tin tuyển dụng' })
    expect(within(dialog).getByLabelText('Hạn nhận hồ sơ')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Gia hạn' }))
    expect(await within(dialog).findByText('Hạn gia hạn phải sau hạn nhận hồ sơ hiện tại.')).toBeInTheDocument()
    expect(mocks.extendEmployerJob).not.toHaveBeenCalled()
  })
})
