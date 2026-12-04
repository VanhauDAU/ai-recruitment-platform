import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { connectPath, EMPLOYER_CONNECT_WINDOW } from '@/entities/messaging/conversation'
import { DEFAULT_SITE_SETTINGS, SiteSettingsContext } from '@/entities/system/site-settings'
import MessageCandidateButton from './MessageCandidateButton'

const connect = vi.hoisted(() => ({ startConversation: vi.fn() }))
vi.mock('@/entities/messaging/conversation/api/conversation.api', async (importOriginal) => ({ ...(await importOriginal()), ...connect }))

function renderButton(application, { connectEnabled = true } = {}) {
  const settings = { ...DEFAULT_SITE_SETTINGS, connect_enabled: connectEnabled }
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SiteSettingsContext.Provider value={{ settings, loading: false, error: null, retry: () => {} }}>
        <MemoryRouter><MessageCandidateButton application={application} /></MemoryRouter>
      </SiteSettingsContext.Provider>
    </QueryClientProvider>,
  )
}

describe('MessageCandidateButton', () => {
  it('opens the conversation of the application in the full-screen ProCV Connect tab', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockReturnValue({})
    connect.startConversation.mockResolvedValue({ public_id: 'cnv_1' })
    renderButton({ public_id: 'app_1', status: 'viewed' })

    await user.click(screen.getByRole('button', { name: /Nhắn tin/ }))

    await waitFor(() => expect(open).toHaveBeenCalledWith(connectPath('employer', 'cnv_1'), EMPLOYER_CONNECT_WINDOW))
    expect(connect.startConversation).toHaveBeenCalledWith('employer', { application: 'app_1' })
    open.mockRestore()
  })

  it('hides when the feature is off or the candidate withdrew, was rejected or is blocked', () => {
    const cases = [
      [{ public_id: 'app_1', status: 'viewed' }, { connectEnabled: false }],
      [{ public_id: 'app_1', status: 'withdrawn' }],
      [{ public_id: 'app_1', status: 'rejected' }],
      [{ public_id: 'app_1', status: 'viewed', candidate_blocked: true }],
    ]
    for (const [application, options] of cases) {
      const { unmount } = renderButton(application, options)
      expect(screen.queryByRole('button', { name: /Nhắn tin/ })).not.toBeInTheDocument()
      unmount()
    }
  })
})
