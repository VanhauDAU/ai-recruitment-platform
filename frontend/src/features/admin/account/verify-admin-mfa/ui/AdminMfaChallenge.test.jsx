import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requestStepUp } from '@/shared/api/step-up'
import { withQueryClient } from '@/test/render-with-query-client'
import AdminMfaChallenge from './AdminMfaChallenge'
import AdminReauthGate from './AdminReauthGate'

const api = vi.hoisted(() => ({
  startAdminMfaEnrollment: vi.fn(),
  verifyAdminMfa: vi.fn(),
  reauthenticateAdmin: vi.fn(),
}))
vi.mock('@/entities/account/admin-mfa', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('qrcode', () => ({ toDataURL: () => Promise.resolve('data:image/png;base64,AAAA') }))

describe('AdminMfaChallenge', () => {
  beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

  it('enrols with the shown key, then shows backup codes before continuing', async () => {
    api.startAdminMfaEnrollment.mockResolvedValue({ secret: 'ABCDEF234567', otpauth_url: 'otpauth://totp/x' })
    api.verifyAdminMfa.mockResolvedValue({ access: 'a', backup_codes: ['abcd-efgh', 'ijkm-npqr'] })
    const onDone = vi.fn()
    render(withQueryClient(
      <AdminMfaChallenge challenge={{ mfa_token: 't', enrollment_required: true }} onDone={onDone} onRestart={vi.fn()} />,
    ))

    expect(await screen.findByText('ABCDEF234567')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Mã xác thực'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))

    expect(api.verifyAdminMfa).toHaveBeenCalledWith('t', '123456')
    expect(await screen.findByText('abcd-efgh')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tải xuống (.txt)' })).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Tôi đã lưu, tiếp tục' }))
    expect(onDone).toHaveBeenCalled()
  })

  it('finishes straight away for an enrolled admin', async () => {
    api.verifyAdminMfa.mockResolvedValue({ access: 'a', backup_codes: null })
    const onDone = vi.fn()
    render(withQueryClient(
      <AdminMfaChallenge challenge={{ mfa_token: 't', enrollment_required: false }} onDone={onDone} onRestart={vi.fn()} />,
    ))

    await userEvent.type(screen.getByLabelText('Mã xác thực'), '654321')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(api.startAdminMfaEnrollment).not.toHaveBeenCalled()
  })
})

describe('AdminReauthGate', () => {
  it('asks for a code when a request needs step-up and resolves after reauthentication', async () => {
    api.reauthenticateAdmin.mockResolvedValue({ reauthenticated_at: 'now' })
    render(<AdminReauthGate />)

    let result
    act(() => {
      requestStepUp().then((value) => { result = value })
    })
    await userEvent.type(await screen.findByLabelText('Mã xác thực'), '111222')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))

    await waitFor(() => expect(result).toBe(true))
    expect(api.reauthenticateAdmin).toHaveBeenCalledWith('111222')
  })
})
