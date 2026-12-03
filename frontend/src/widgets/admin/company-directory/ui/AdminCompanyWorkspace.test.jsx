import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminCompanyWorkspace from './AdminCompanyWorkspace'

const { companyApi, updateApi } = vi.hoisted(() => ({
  companyApi: {
    getAdminCompanies: vi.fn(),
    getAdminCompanySummary: vi.fn(),
  },
  updateApi: {
    getAdminCompanyUpdateRequests: vi.fn(),
  },
}))

vi.mock('@/entities/company/admin-company', async (importOriginal) => ({
  ...(await importOriginal()),
  ...companyApi,
}))
vi.mock('@/entities/company/admin-employer-verification', async (importOriginal) => ({
  ...(await importOriginal()),
  ...updateApi,
}))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderWorkspace({ initialEntry = '/quan-tri/cong-ty' } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/quan-tri/cong-ty" element={<AdminCompanyWorkspace />} />
          <Route path="*" element={null} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AdminCompanyWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    companyApi.getAdminCompanies.mockResolvedValue({ count: 0, results: [] })
    companyApi.getAdminCompanySummary.mockResolvedValue({
      total: 0,
      pending_update_requests: 0,
      companies_without_single_owner: 0,
    })
    updateApi.getAdminCompanyUpdateRequests.mockResolvedValue({ count: 0, results: [] })
  })

  it('opens the requested company update tab with its company filter', async () => {
    renderWorkspace({ initialEntry: '/quan-tri/cong-ty?tab=updates&company=co_alpha' })

    expect(screen.getByRole('tab', { name: 'Yêu cầu cập nhật' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await waitFor(() => expect(updateApi.getAdminCompanyUpdateRequests).toHaveBeenCalledWith(
      {
        page: 1,
        status: 'submitted',
        company: 'co_alpha',
        ordering: '-updated_at',
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ))
    expect(companyApi.getAdminCompanies).not.toHaveBeenCalled()
  })

  it('opens the update queue from the overview shortcut', async () => {
    const user = userEvent.setup()
    renderWorkspace()

    const tiles = await screen.findByRole('group', { name: 'Tóm tắt công ty' })
    await user.click(within(tiles).getByRole('button', { name: /Yêu cầu cập nhật/ }))

    expect(screen.getByRole('tab', { name: 'Yêu cầu cập nhật' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await waitFor(() => expect(updateApi.getAdminCompanyUpdateRequests).toHaveBeenCalled())
  })

  it('sorts update requests on the server under the tab-scoped ordering param', async () => {
    const user = userEvent.setup()
    updateApi.getAdminCompanyUpdateRequests.mockResolvedValue({
      count: 1,
      results: [{ public_id: 'cur_alpha', status: 'submitted', company: { name: 'Công ty Alpha' }, changes: {}, created_at: null, updated_at: null }],
    })
    renderWorkspace({ initialEntry: '/quan-tri/cong-ty?tab=updates' })

    await screen.findByText('Công ty Alpha')
    await user.click(screen.getByRole('button', { name: 'Công ty' }))

    await waitFor(() => expect(updateApi.getAdminCompanyUpdateRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({ ordering: 'company__company_name', page: 1 }),
      expect.anything(),
    ))
    expect(screen.getByTestId('location')).toHaveTextContent('update_ordering=company__company_name')
    expect(screen.getByRole('columnheader', { name: 'Công ty' })).toHaveAttribute('aria-sort', 'ascending')
  })

  it('shows enough context and a clear action for each pending update', async () => {
    const user = userEvent.setup()
    updateApi.getAdminCompanyUpdateRequests.mockResolvedValue({
      count: 1,
      results: [{
        public_id: 'cur_alpha',
        company: {
          public_id: 'co_alpha',
          name: 'Công ty Alpha',
          tax_code: '***4567',
        },
        requested_by_email: 'owner@example.com',
        requested_by_public_id: 'usr_owner',
        changes: {
          company_name: 'Tên mới',
          tax_code: '0123456789',
          website_url: 'https://alpha.example',
        },
        is_sensitive: true,
        documents: [{ public_id: 'doc_1' }],
        proof_type_label: 'Giấy đăng ký doanh nghiệp',
        updated_at: '2026-07-02T10:00:00Z',
        created_at: '2026-07-01T08:00:00Z',
      }],
    })
    renderWorkspace({ initialEntry: '/quan-tri/cong-ty?tab=updates' })

    expect(await screen.findByText('Công ty Alpha')).toBeInTheDocument()
    expect(screen.getByText('Tên pháp lý')).toBeInTheDocument()
    expect(screen.getByText('Mã số thuế')).toBeInTheDocument()
    expect(screen.getByText('Website')).toBeInTheDocument()
    expect(screen.getByText('Thay đổi pháp lý')).toBeInTheDocument()
    expect(screen.getByText('1 tài liệu · Giấy đăng ký doanh nghiệp')).toBeInTheDocument()
    const row = document.querySelector('tr[data-row-key="cur_alpha"]')
    const open = within(row).getByRole('button', { name: 'Mở yêu cầu' })
    expect(open).toBeEnabled()

    await user.click(open)

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/quan-tri/nha-tuyen-dung/usr_owner?tab=verification&company_update=cur_alpha',
    )
  })
})
