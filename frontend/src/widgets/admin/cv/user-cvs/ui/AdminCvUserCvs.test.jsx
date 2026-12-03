import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { lockAdminUserCv } from '@/entities/cv/cv-template'
import { withQueryClient } from '@/test/render-with-query-client'
import AdminCvUserCvs from './AdminCvUserCvs'

vi.mock('@/entities/cv/cv', async () => ({
  ...(await vi.importActual('@/entities/cv/cv/api/cv.keys')), FittedCvPreview: () => null }))
vi.mock('@/entities/cv/cv-template', async () => ({
  ...(await vi.importActual('@/entities/cv/cv-template/api/cv-template.keys')),
  ...(await vi.importActual('@/entities/cv/cv-template/api/cv-template-admin.keys')),
  getAdminUserCvs: vi.fn(async () => ({
    count: 1,
    results: [{ public_id: 'cv_1', candidate_public_id: 'usr_1', source: 'builder', lifecycle_status: 'published', application_count: 2, is_locked: false }],
  })),
  lockAdminUserCv: vi.fn(async () => ({})),
  unlockAdminUserCv: vi.fn(),
  viewAdminUserCvContent: vi.fn(),
}))

describe('AdminCvUserCvs', () => {
  it('locks a CV only after a logged reason of at least 10 characters', async () => {
    render(withQueryClient(<MemoryRouter><AdminCvUserCvs /></MemoryRouter>))
    fireEvent.click(await screen.findByRole('button', { name: 'Khóa cv_1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Khóa CV cv_1' })
    const reason = await screen.findByRole('textbox', { name: /Lý do/ })

    fireEvent.change(reason, { target: { value: 'ngắn' } })
    fireEvent.click(screen.getByRole('button', { name: 'Khóa CV' }))
    await waitFor(() => expect(dialog).toHaveTextContent(/10/))
    expect(lockAdminUserCv).not.toHaveBeenCalled()

    fireEvent.change(reason, { target: { value: 'Xử lý khiếu nại số 4521' } })
    fireEvent.click(screen.getByRole('button', { name: 'Khóa CV' }))
    await waitFor(() => expect(lockAdminUserCv).toHaveBeenCalledWith('cv_1', 'Xử lý khiếu nại số 4521'))
  })
})
