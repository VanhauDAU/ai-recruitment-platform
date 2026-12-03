import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bannerQueries } from '@/entities/content/banner'
import { createTestQueryClient, withQueryClient } from '@/test/render-with-query-client'
import EmployerPromoBanners from './EmployerPromoBanners'

const { getBanners } = vi.hoisted(() => ({ getBanners: vi.fn() }))
vi.mock('@/entities/content/banner/api/banner.api', async (importOriginal) => ({ ...(await importOriginal()), getBanners }))

const banners = ['Ưu đãi Tết', 'Gói Top Max', 'Tìm CV', 'Hội thảo HR'].map((title, index) => ({
  id: index + 1,
  kind: 'image',
  title,
  image_url: `https://cdn.example.com/b${index + 1}.webp`,
  cta_url: index === 2 ? '/tuyendung/app/tim-cv' : `https://procv.site/khuyen-mai/${index + 1}`,
}))

// Khung nhìn: `wide` là từ 768px (2 banner một trang); `reduced` bật giảm chuyển động.
function stubViewport({ wide = true, reduced = false } = {}) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: (wide && query.includes('min-width: 768px')) || (reduced && query.includes('reduce')),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }))
}

// Dữ liệu có sẵn trong cache để carousel dựng ngay (không phải chờ query dưới đồng hồ giả).
function renderBanners(items = banners) {
  getBanners.mockResolvedValue(items)
  const client = createTestQueryClient()
  client.setQueryData(bannerQueries.public('employer_dashboard').queryKey, items)
  return render(withQueryClient(<EmployerPromoBanners />, client))
}

const visibleTitles = () => screen.getAllByRole('link').map((link) => link.title)

describe('EmployerPromoBanners', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    stubViewport()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('shows two banners per page that open their link in a new tab', () => {
    renderBanners()

    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.title)).toEqual(['Ưu đãi Tết', 'Gói Top Max'])
    expect(links[0]).toHaveAttribute('href', 'https://procv.site/khuyen-mai/1')
    for (const link of links) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
    expect(screen.getByRole('img', { name: 'Ưu đãi Tết' })).toHaveAttribute('src', 'https://cdn.example.com/b1.webp')
  })

  it('advances a whole page every 5 seconds and loops back to the first', () => {
    renderBanners()
    act(() => vi.advanceTimersByTime(5000))
    expect(visibleTitles()).toEqual(['Tìm CV', 'Hội thảo HR'])
    act(() => vi.advanceTimersByTime(5000))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết', 'Gói Top Max'])
  })

  it('pauses while hovered and moves with the arrow buttons', () => {
    renderBanners()
    fireEvent.mouseEnter(screen.getByRole('region', { name: 'Banner nổi bật' }))
    act(() => vi.advanceTimersByTime(15000))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết', 'Gói Top Max'])

    fireEvent.click(screen.getByRole('button', { name: 'Banner trước' }))
    expect(visibleTitles()).toEqual(['Tìm CV', 'Hội thảo HR'])
    fireEvent.click(screen.getByRole('button', { name: 'Banner tiếp theo' }))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết', 'Gói Top Max'])
  })

  it('does not auto-advance when reduced motion is preferred', () => {
    stubViewport({ reduced: true })
    renderBanners()
    act(() => vi.advanceTimersByTime(15000))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết', 'Gói Top Max'])
  })

  it('shows one banner per page on phones', () => {
    stubViewport({ wide: false })
    renderBanners(banners.slice(0, 3))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết'])
    act(() => vi.advanceTimersByTime(5000))
    expect(visibleTitles()).toEqual(['Gói Top Max'])
  })

  it('has no arrows or auto-slide when everything fits on one page', () => {
    renderBanners(banners.slice(0, 2))
    expect(screen.queryByRole('button', { name: 'Banner tiếp theo' })).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(15000))
    expect(visibleTitles()).toEqual(['Ưu đãi Tết', 'Gói Top Max'])
  })
})

describe('EmployerPromoBanners without banners', () => {
  it.each([
    ['no banners are running', () => getBanners.mockResolvedValue([])],
    ['loading fails', () => getBanners.mockRejectedValue(new Error('offline'))],
  ])('renders nothing when %s', async (_, arrange) => {
    arrange()
    const { container } = render(withQueryClient(<EmployerPromoBanners />))
    await waitFor(() => expect(container).toBeEmptyDOMElement())
    expect(getBanners).toHaveBeenCalledWith('employer_dashboard')
  })
})
