import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import Footer from './Footer'

vi.mock('@/entities/system/site-settings', async (importOriginal) => ({
  ...await importOriginal(),
  useSiteSettings: () => ({ settings: { footer_show_link_groups: false }, siteName: 'ProCV' }),
}))

vi.mock('@/entities/system/consent', () => ({ useConsent: () => ({ isEnabled: false }) }))

it('links signed-out visitors to the public privacy and cookie policies without a configured privacy URL', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><Footer /></MemoryRouter>
    </QueryClientProvider>,
  )

  expect(screen.getByRole('link', { name: 'Chính sách bảo mật' })).toHaveAttribute('href', '/chinh-sach-bao-mat')
  expect(screen.getByRole('link', { name: 'Chính sách cookie' })).toHaveAttribute('href', '/chinh-sach-cookie')
})
