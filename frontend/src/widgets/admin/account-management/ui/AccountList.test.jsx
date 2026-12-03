import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { LIST_KEYS } from '../model/account-query'
import AccountList from './AccountList'

const recruiter = {
  public_id: 'usr_recruiter',
  email: 'recruiter@example.com',
  full_name: 'Nhà tuyển dụng',
  role: 'employer',
  status: 'active',
  date_joined: null,
  last_activity_at: null,
  context: {
    position_title: 'Trưởng phòng nhân sự',
    company_role_label: 'Quản lý công ty',
    company: { public_id: 'com_1', name: 'Công ty Ánh Dương', tax_code: '***5678' },
    verification: { status: 'pending', status_label: 'Chờ duyệt', submitted_at: new Date(Date.now() - 5 * 36e5).toISOString(), missing_step_count: 2 },
    next_action: { code: 'verification_review', company_update_public_id: null },
  },
}

const EMPTY_FILTERS = Object.fromEntries(LIST_KEYS.map((key) => [key, '']))

function renderList(filters = {}) {
  const list = {
    filters: { ...EMPTY_FILTERS, ...filters },
    page: 1,
    search: '',
    hasFilters: false,
    set: vi.fn(),
    setSearch: vi.fn(),
    setPage: vi.fn(),
    setOrdering: vi.fn(),
    clear: vi.fn(),
  }
  const onOpenDetail = vi.fn()
  render(
    <MemoryRouter>
      <AccountList
        recruiterOnly
        list={list}
        tiles={{ ariaLabel: 'Tổng quan nhà tuyển dụng', value: 'all', onChange: vi.fn(), items: [] }}
        quick={{ quickItems: [], quickValue: '', onQuick: vi.fn() }}
        query={{ data: { count: 1, results: [recruiter] }, isPending: false, isError: false }}
        pageSize={20}
        actions={{
          detailHref: (row) => `/quan-tri/nha-tuyen-dung/${row.public_id}`,
          onOpenDetail,
          onEdit: vi.fn(),
          onSecurity: vi.fn(),
          canEdit: () => true,
          canManageSecurity: () => false,
        }}
      />
    </MemoryRouter>,
  )
  return { list, onOpenDetail }
}

describe('AccountList (recruiters)', () => {
  it('shows the decision columns first, with the next action as a direct link', () => {
    const { list } = renderList()
    const headers = ['Nhà tuyển dụng', 'Việc cần làm', 'Xác thực', 'Công ty', 'Tài khoản']
    headers.forEach((name) => expect(screen.getByRole('columnheader', { name })).toHaveAttribute('aria-sort'))
    const row = screen.getByTestId('admin-account-row-usr_recruiter')

    expect(within(row).getByText('Trưởng phòng nhân sự · Quản lý công ty')).toBeInTheDocument()
    expect(within(row).getByText('Tham gia Chưa có')).toBeInTheDocument()
    expect(within(row).getByText('MST ***5678')).toBeInTheDocument()
    expect(within(row).getByText('Chờ 5 giờ')).toBeInTheDocument()
    expect(within(row).getByText('Hồ sơ xác thực chờ duyệt')).toBeInTheDocument()
    expect(within(row).getByText('Chưa hoạt động')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Duyệt xác thực' }))
      .toHaveAttribute('href', '/quan-tri/nha-tuyen-dung/usr_recruiter?tab=verification')

    fireEvent.click(screen.getByRole('button', { name: 'Việc cần làm' }))
    expect(list.setOrdering).toHaveBeenCalledWith('next_action')
  })

  it('opens the detail page from the row, with the name as a real link', () => {
    const { onOpenDetail } = renderList()
    expect(screen.getByRole('link', { name: 'Nhà tuyển dụng' })).toHaveAttribute('href', '/quan-tri/nha-tuyen-dung/usr_recruiter')
    expect(screen.queryByRole('button', { name: /Xem nhanh/ })).not.toBeInTheDocument()

    fireEvent.click(within(screen.getByTestId('admin-account-row-usr_recruiter')).getByText('Chờ duyệt'))
    expect(onOpenDetail).toHaveBeenCalledWith(recruiter)
    // Link việc cần làm và nút hành động trên dòng không mở chi tiết lần nữa.
    fireEvent.click(screen.getByRole('link', { name: 'Duyệt xác thực' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sửa hồ sơ' }))
    expect(onOpenDetail).toHaveBeenCalledTimes(1)
  })

  it('lists the advanced conditions in use as removable chips', () => {
    const { list } = renderList({ status: 'active', email_verified: 'true', created_from: '2026-11-01', created_to: '2026-11-30' })

    expect(screen.getByText('Xác minh email: Có')).toBeInTheDocument()
    expect(screen.getByText('Ngày tạo: 01/11/2026 → 30/11/2026')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xác minh email: Có/ }))
    expect(list.set).toHaveBeenCalledWith({ email_verified: '' })
    fireEvent.click(screen.getByRole('button', { name: /Ngày tạo/ }))
    expect(list.set).toHaveBeenLastCalledWith({ created_from: '', created_to: '' })
  })
})
