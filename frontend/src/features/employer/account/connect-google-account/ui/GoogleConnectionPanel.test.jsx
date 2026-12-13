import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import GoogleConnectionPanel from './GoogleConnectionPanel'

const mocks = vi.hoisted(() => ({ getGoogleConnection: vi.fn(), startGoogleConnect: vi.fn(), disconnectGoogle: vi.fn() }))
vi.mock('@/entities/account/google-connection/api/google-connection.api', async (importOriginal) => ({ ...(await importOriginal()), ...mocks }))

const renderPanel = (entry = '/tuyendung/app/cai-dat/tich-hop') => render(withQueryClient(
  <MemoryRouter initialEntries={[entry]}><GoogleConnectionPanel /></MemoryRouter>,
))

describe('GoogleConnectionPanel', () => {
  beforeEach(() => Object.values(mocks).forEach((mock) => mock.mockReset()))

  it('starts the Google consent redirect and links the privacy policy', async () => {
    const user = userEvent.setup()
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    mocks.getGoogleConnection.mockResolvedValue({ available: true, connected: false, status: null, email: '' })
    mocks.startGoogleConnect.mockResolvedValue('https://accounts.google.com/o/oauth2/v2/auth?state=x')
    renderPanel()

    const card = await screen.findByRole('region', { name: 'Google Meet' })
    expect(within(card).getByRole('link', { name: 'Xem Chính sách bảo mật' })).toHaveAttribute('href', '/chinh-sach-bao-mat')
    await user.click(within(card).getByRole('button', { name: 'Kết nối Google' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?state=x'))
    vi.unstubAllGlobals()
  })

  it('shows the connected account, the callback result and disconnects after confirming', async () => {
    const user = userEvent.setup()
    mocks.getGoogleConnection.mockResolvedValue({
      available: true, connected: true, status: 'connected', email: 'ntd@gmail.com', connected_at: '2026-12-13T03:00:00Z',
    })
    mocks.disconnectGoogle.mockResolvedValue()
    renderPanel('/tuyendung/app/cai-dat/tich-hop?google=connected')

    const card = await screen.findByRole('region', { name: 'Google Meet' })
    expect(within(card).getByText(/ntd@gmail\.com/)).toBeInTheDocument()
    expect(within(card).getByText(/Đã kết nối Google/)).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Ngắt kết nối' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngắt kết nối' }))
    await waitFor(() => expect(mocks.disconnectGoogle).toHaveBeenCalled())
  })

  it('asks to reconnect an expired connection and stays hidden when unavailable', async () => {
    mocks.getGoogleConnection.mockResolvedValue({ available: true, connected: true, status: 'expired', email: 'a@gmail.com', connected_at: null })
    const { unmount } = renderPanel()
    expect(await screen.findByRole('button', { name: 'Kết nối lại Google' })).toBeInTheDocument()
    unmount()

    mocks.getGoogleConnection.mockResolvedValue({ available: false })
    const { container } = renderPanel()
    await waitFor(() => expect(mocks.getGoogleConnection).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })
})
