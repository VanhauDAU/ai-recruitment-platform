import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import BlogSidebar from './BlogSidebar'

vi.mock('@/entities/content/banner/api/banner.api', () => ({
  getBanners: vi.fn(() => Promise.resolve([])),
}))

vi.mock('@/entities/system/site-settings', () => ({
  settingText: (value, fallback) => value || fallback,
  useSiteSettings: () => ({
    settings: { blog_support_docs_title: 'Tài liệu hỗ trợ tìm việc' },
  }),
}))

vi.mock('@/entities/job/job', () => ({
  getJobSuggestions: vi.fn(() => Promise.resolve([])),
  jobKeys: { suggestions: (term) => ['jobs', 'suggestions', term] },
}))

vi.mock('@/entities/system/location/api/location.api', () => ({
  getProvinces: vi.fn(() => Promise.resolve([])),
}))

vi.mock('@/entities/content/blog/api/blog.api', () => ({
  getBlogPinnedPosts: vi.fn(() => Promise.resolve([
    { slug: 'kinh-nghiem-phong-van', title: 'Kinh nghiệm phỏng vấn' },
  ])),
}))

describe('BlogSidebar support documents', () => {
  it('uses black by default and the configured brand color for interactive states', async () => {
    render(withQueryClient(<MemoryRouter><BlogSidebar /></MemoryRouter>))

    const heading = await screen.findByRole('heading', { name: 'Tài liệu hỗ trợ tìm việc' })
    const link = screen.getByRole('link', { name: /Kinh nghiệm phỏng vấn/ })

    expect(heading).toHaveClass('text-slate-950')
    expect(link.className).toContain('!text-slate-950')
    expect(link.className).toContain('hover:!text-[var(--brand-primary)]')
    expect(link.className).toContain('focus-visible:!text-[var(--brand-primary)]')
  })
})
