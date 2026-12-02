import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import ApplicationTable from './ApplicationTable'

const APPLICATION = {
  public_id: 'app_1',
  candidate_name: 'Nguyễn Văn A',
  job_title: 'Kỹ sư dữ liệu',
  status: 'viewed',
  applied_at: '2026-12-01T08:00:00Z',
  ai_match_status: 'ready',
  ai_match_score: 95,
  ai_match_level: 'very_high',
}

function renderTable() {
  const workspace = {
    applications: [APPLICATION],
    listQuery: { isPending: false, isError: false, isPlaceholderData: false, data: { results: [APPLICATION] } },
    rankingEnabled: true,
    scheduleInterview: vi.fn(),
    selectedKeys: [],
    setSelectedKeys: vi.fn(),
    ordering: '',
    setOrdering: vi.fn(),
    openApplication: vi.fn(),
    setListFilters: vi.fn(),
    page: 1,
    pageSize: 20,
    applicationCount: 1,
    changePage: vi.fn(),
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><ApplicationTable workspace={workspace} /></MemoryRouter>
    </QueryClientProvider>,
  )
  return workspace
}

describe('ApplicationTable', () => {
  it('opens the AI assessment tab when the match chip is clicked', async () => {
    const workspace = renderTable()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Xem vì sao hồ sơ có mức phù hợp này' }))

    expect(workspace.openApplication).toHaveBeenCalledTimes(1)
    expect(workspace.openApplication).toHaveBeenCalledWith(APPLICATION, 'ai')
  })
})
