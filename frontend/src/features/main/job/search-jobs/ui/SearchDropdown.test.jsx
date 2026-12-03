import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SearchDropdown from './SearchDropdown'

const EMPTY = { suggestions: [], companies: [], categories: [], did_you_mean: null, popular: [] }

const mocks = vi.hoisted(() => ({
  getJobs: vi.fn(),
  getJobSearchSuggestions: vi.fn(),
  getCandidateJobRecommendations: vi.fn(),
  navigate: vi.fn(),
  session: { isAuthenticated: false, user: null },
}))

vi.mock('react-router', async (importOriginal) => ({ ...(await importOriginal()), useNavigate: () => mocks.navigate }))
vi.mock('@/entities/account/session', () => ({ useSession: () => mocks.session }))
vi.mock('@/entities/company/company', () => ({
  CompanyLogo: ({ company }) => <span data-testid="company-logo" data-logo={company.logo_url || ''} />,
  companyDetailPath: (slug) => `/cong-ty/${slug}`,
}))
vi.mock('@/entities/job/job', () => ({
  formatLocations: () => 'Hà Nội',
  formatNumber: (value) => String(value),
  formatSalary: () => 'Thỏa thuận',
  getCandidateJobRecommendations: mocks.getCandidateJobRecommendations,
  getJobSearchSuggestions: mocks.getJobSearchSuggestions,
  getJobs: mocks.getJobs,
  jobDetailPath: (job) => `/viec-lam/${job.public_id}`,
  jobKeys: {
    candidateRecommendations: (params) => ['rec', params],
    list: (params) => ['list', params],
    searchSuggest: (q, by) => ['suggest', q, by],
  },
}))
vi.mock('@/shared/hooks/use-debounced-value', () => ({ default: (value) => value }))

const job = (id, extra = {}) => ({ public_id: id, title: `Job ${id}`, company_name: 'Acme', company_logo_url: `https://cdn/${id}.png`, ...extra })

function renderDropdown(props = {}) {
  const wrapper = document.createElement('div')
  const input = document.createElement('input')
  wrapper.appendChild(input)
  document.body.appendChild(wrapper)
  wrapper.getBoundingClientRect = () => ({ left: 10, top: 20, bottom: 40, width: 320 })
  const wrapperRef = { current: wrapper }
  const ui = (extra = {}) => withQueryClient(
    <BrowserRouter>
      <SearchDropdown open onClose={vi.fn()} onSelect={vi.fn()} wrapperRef={wrapperRef} {...props} {...extra} />
    </BrowserRouter>,
  )
  const result = render(ui())
  return { ...result, wrapper, input }
}

describe('SearchDropdown', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('procv_consent_v1', JSON.stringify({ necessary: true, preferences: true, analytics: false, marketing: false }))
    mocks.session = { isAuthenticated: false, user: null }
    mocks.getJobs.mockReset().mockResolvedValue({ count: 0, results: [] })
    mocks.getJobSearchSuggestions.mockReset().mockResolvedValue(EMPTY)
    mocks.getCandidateJobRecommendations.mockReset()
    mocks.navigate.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows history and popular titles when empty, and can remove or clear history', async () => {
    localStorage.setItem('search_history', JSON.stringify([{ q: 'React', by: 'title', count: 2 }, { q: 'Vue', by: 'company', count: null }]))
    mocks.getJobSearchSuggestions.mockResolvedValue({ ...EMPTY, popular: [{ term: 'Kế toán', open_jobs: 14 }] })
    const onSelect = vi.fn()
    renderDropdown({ onSelect })

    fireEvent.click(await screen.findByRole('option', { name: /Kế toán/ }))
    expect(onSelect).toHaveBeenCalledWith('Kế toán', 'title')
    expect(mocks.getJobSearchSuggestions).toHaveBeenCalledWith('', 'title')

    fireEvent.click(screen.getByRole('button', { name: 'Xóa “React”' }))
    expect(screen.queryByRole('option', { name: /^React/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xóa tất cả' }))
    expect(localStorage.getItem('search_history')).toBeNull()
  })

  it('groups typed suggestions into keywords, companies and categories', async () => {
    mocks.getJobSearchSuggestions.mockResolvedValue({
      ...EMPTY,
      suggestions: ['Kế toán tổng hợp'],
      companies: [{ name: 'Kế toán Ulvex', slug: 'ulvex', logo_url: 'https://cdn/ulvex.png', open_jobs: 3 }],
      categories: [{ id: 7, name: 'Kế toán', open_jobs: 77 }],
    })
    const onSelect = vi.fn()
    renderDropdown({ keyword: 'ke toan', onSelect })

    const keyword = await screen.findByRole('option', { name: 'Kế toán tổng hợp' })
    // Bỏ dấu khi tô đậm: "ke toan" khớp "Kế toán".
    expect(keyword.querySelector('[data-match]')).toHaveTextContent('Kế')
    fireEvent.click(keyword)
    expect(onSelect).toHaveBeenCalledWith('Kế toán tổng hợp', 'title')

    fireEvent.click(screen.getByRole('option', { name: /Kế toán Ulvex/ }))
    expect(mocks.navigate).toHaveBeenCalledWith('/cong-ty/ulvex')
    fireEvent.click(screen.getByRole('option', { name: /^Kế toán\s*77/ }))
    expect(mocks.navigate).toHaveBeenCalledWith('/viec-lam?cat=7')
  })

  it('offers the closest keyword when the query matches nothing', async () => {
    mocks.getJobSearchSuggestions.mockResolvedValue({ ...EMPTY, did_you_mean: 'Kế Toán' })
    const onSelect = vi.fn()
    renderDropdown({ keyword: 'ketoan', onSelect })

    fireEvent.click(await screen.findByRole('option', { name: /Có phải bạn muốn tìm/ }))

    expect(onSelect).toHaveBeenCalledWith('Kế Toán', 'title')
  })

  it('lists matching jobs with company logos and a see-all link', async () => {
    mocks.getJobs.mockImplementation(async (params) => (params.search ? { count: 9, results: [job('a'), job('b')] } : { count: 0, results: [] }))
    const onSelect = vi.fn()
    renderDropdown({ keyword: 'react', onSelect })

    expect(await screen.findByText('Việc làm khớp “react”')).toBeInTheDocument()
    expect(screen.getAllByTestId('company-logo')[0]).toHaveAttribute('data-logo', 'https://cdn/a.png')
    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả 9/ }))
    expect(onSelect).toHaveBeenCalledWith('react', 'title')
  })

  it('shows AI picks to a signed-in candidate before anything is typed', async () => {
    mocks.session = { isAuthenticated: true, user: { role: 'candidate' } }
    mocks.getCandidateJobRecommendations.mockResolvedValue({ ai_recommendation_enabled: true, results: [job('ai', { match_score: 92 })], pagination: { total: 1 } })
    renderDropdown()

    expect(await screen.findByText('Gợi ý AI dành cho bạn')).toBeInTheDocument()
    expect(await screen.findByText('Phù hợp 92%')).toBeInTheDocument()
  })

  it('widens a title search to company names before giving up', async () => {
    mocks.getJobs.mockImplementation(async (params) => (params.search_by === 'both' ? { count: 7, results: [job('vireo')] } : { count: 0, results: [] }))
    const onSelect = vi.fn()
    renderDropdown({ keyword: 'vireo', onSelect })

    expect(await screen.findByRole('option', { name: /Job vireo/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả 7/ }))
    expect(onSelect).toHaveBeenCalledWith('vireo', 'both')
  })

  it('falls back to the newest jobs when the keyword has no match', async () => {
    mocks.getJobs.mockImplementation(async (params) => (params.search ? { count: 0, results: [] } : { count: 1, results: [job('new')] }))
    renderDropdown({ keyword: 'zzz' })

    expect(await screen.findByText('Chưa có tin khớp — việc làm mới nhất')).toBeInTheDocument()
    expect(screen.getByText('Job new')).toBeInTheDocument()
  })

  it('moves through options with the arrow keys and picks one with Enter', async () => {
    mocks.getJobSearchSuggestions.mockResolvedValue({ ...EMPTY, suggestions: ['React developer', 'React native'] })
    const onSelect = vi.fn()
    const parentEnter = vi.fn()
    const { input, wrapper } = renderDropdown({ keyword: 'react', onSelect })
    wrapper.addEventListener('keydown', (event) => { if (event.key === 'Enter') parentEnter() })
    await screen.findByRole('option', { name: 'React native' })

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: 'React developer' })).toHaveAttribute('data-active', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', 'search-option-kw-React developer')
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSelect).toHaveBeenCalledWith('React developer', 'title')
    expect(parentEnter).not.toHaveBeenCalled()
  })

  it('closes on Escape and on a click outside', async () => {
    const onClose = vi.fn()
    const { input } = renderDropdown({ onClose })
    await waitFor(() => expect(mocks.getJobs).toHaveBeenCalled())

    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.mouseDown(document.body)

    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('keeps both columns on desktop and caps the height', async () => {
    renderDropdown()

    await waitFor(() => expect(mocks.getJobs).toHaveBeenCalled())
    expect(screen.getByTestId('search-dropdown')).toHaveClass('max-h-[min(32rem,calc(100dvh-1.5rem))]', 'overflow-y-auto')
    expect(document.body.querySelector('[class~="md:w-[420px]"]')).toHaveClass('md:shrink-0')
    expect(document.body.querySelector('[class~="md:min-w-[360px]"]')).toBeInTheDocument()
  })
})
