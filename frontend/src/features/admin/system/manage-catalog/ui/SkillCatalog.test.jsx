import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { skillListParams, skillOrdering } from '../model/catalog'
import SkillCatalog from './SkillCatalog'

const api = vi.hoisted(() => ({
  getAdminSkills: vi.fn(),
  getAdminSkillSummary: vi.fn(),
  getAdminSkillGroups: vi.fn(),
  updateAdminSkill: vi.fn(),
  bulkUpdateAdminSkills: vi.fn(),
}))
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }))

vi.mock('@/entities/system/admin-catalog', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/account/session', () => ({ useSession: () => ({ user: { admin_access: { is_superuser: true } } }) }))
vi.mock('@/shared/lib/toast', () => ({ message: toast }))

const usage = { jobs: 12, cvs: 3, candidates: 0 }
const skills = [
  { id: 1, name: 'ReactJS', aliases: ['React.js', 'React', 'ReactJS 18'], group: null, group_name: '', source: 'employer', is_active: true, usage, usage_total: 15, created_at: '2026-11-20T00:00:00Z' },
  { id: 2, name: 'Django', aliases: [], group: 5, group_name: 'Backend', source: 'seed', is_active: true, usage: { jobs: 0, cvs: 0, candidates: 0 }, usage_total: 0, created_at: '2026-11-20T00:00:00Z' },
]

function renderCatalog(url = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter initialEntries={[url]}>
      <QueryClientProvider client={client}><SkillCatalog /></QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('SkillCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getAdminSkills.mockResolvedValue({ count: 2, results: skills })
    api.getAdminSkillSummary.mockResolvedValue({ ungrouped: 1, duplicates: 0 })
    api.getAdminSkillGroups.mockResolvedValue([{ id: 5, name: 'Backend', is_active: true, skill_count: 1, is_system: false, parent: null }])
    api.updateAdminSkill.mockResolvedValue({})
    api.bulkUpdateAdminSkills.mockResolvedValue({})
  })

  it('shows usage, source and only the cleanup chips that still have work', async () => {
    renderCatalog()
    expect(await screen.findByText('ReactJS')).toBeInTheDocument()
    expect(screen.getByText('NTD thêm')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '1 chưa có nhóm' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /có thể trùng/ })).not.toBeInTheDocument()
  })

  it('filters by a cleanup chip', async () => {
    renderCatalog()
    fireEvent.click(await screen.findByRole('button', { name: '1 chưa có nhóm' }))
    await waitFor(() => expect(api.getAdminSkills).toHaveBeenLastCalledWith(
      expect.objectContaining({ ungrouped: true, page: 1 }),
      expect.anything(),
    ))
  })

  it('sorts by usage on the server, only in the direction the backend supports', async () => {
    renderCatalog()
    await screen.findByText('ReactJS')
    expect(screen.getByRole('columnheader', { name: 'Tên' })).toHaveAttribute('aria-sort', 'ascending')

    fireEvent.click(screen.getByRole('button', { name: 'Dùng' }))
    expect(screen.getByRole('columnheader', { name: 'Dùng' })).toHaveAttribute('aria-sort', 'descending')
    await waitFor(() => expect(api.getAdminSkills).toHaveBeenLastCalledWith(
      expect.objectContaining({ ordering: 'usage' }),
      expect.anything(),
    ))
  })

  it('hides a skill at once and offers undo', async () => {
    renderCatalog()
    fireEvent.click(await screen.findByRole('switch', { name: 'Hiện ReactJS' }))
    await waitFor(() => expect(api.updateAdminSkill).toHaveBeenCalledWith(1, { is_active: false }))
    const [text, options] = toast.mock.calls.at(-1)
    expect(text).toBe('Đã ẩn “ReactJS”')
    options.action.onClick()
    await waitFor(() => expect(api.updateAdminSkill).toHaveBeenLastCalledWith(1, { is_active: true }))
  })

  it('shows bulk actions while rows are selected', async () => {
    renderCatalog()
    await screen.findByText('ReactJS')
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Chọn dòng' })[0])
    const bar = screen.getByRole('region', { name: /Đã chọn 1|1/ })
    fireEvent.click(within(bar).getByRole('button', { name: 'Ẩn' }))
    await waitFor(() => expect(api.bulkUpdateAdminSkills).toHaveBeenCalledWith([1], { is_active: false }))
    expect(screen.queryByRole('region', { name: /1/ })).not.toBeInTheDocument()
  })
})

describe('skill list model', () => {
  it('maps URL filters to API parameters', () => {
    expect(skillListParams({ q: 'go', group: '5', source: '', status: 'hidden', ordering: '-usage', cleanup: 'duplicates' }, 2))
      .toEqual({ page: 2, page_size: 50, ordering: 'usage', search: 'go', group: '5', is_active: false, duplicates: true })
    expect(skillListParams({}, 1)).toEqual({ page: 1, page_size: 50, ordering: 'name', is_active: true })
  })

  it('skips sort directions the backend does not offer', () => {
    expect(skillOrdering('usage')).toBe('-usage')
    expect(skillOrdering('-name')).toBe('')
    expect(skillOrdering('created_at')).toBe('-created_at')
    expect(skillOrdering('')).toBe('')
  })
})
