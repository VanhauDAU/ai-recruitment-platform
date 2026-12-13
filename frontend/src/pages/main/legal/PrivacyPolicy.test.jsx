import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { changeLocale } from '@/shared/config/i18n'
import PrivacyPolicy from './PrivacyPolicy'

const GOOGLE_COMMITMENT = "ProCV's use and transfer of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements."

function renderPolicy() {
  render(<MemoryRouter><PrivacyPolicy /></MemoryRouter>)
}

afterEach(() => {
  changeLocale('vi', { reload: false })
})

describe('PrivacyPolicy', () => {
  it('discloses Google data usage in Vietnamese and includes the English Limited Use commitment', () => {
    renderPolicy()

    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách bảo mật' })).toBeVisible()
    const googleSection = screen.getByRole('heading', { name: 'Dữ liệu người dùng Google' }).closest('section')
    const google = within(googleSection)
    expect(google.getByText(/openid email profile/)).toBeVisible()
    expect(google.getByText(/meetings\.space\.created/)).toBeVisible()
    expect(google.getByRole('link', { name: /Cài đặt › Tích hợp/ }))
      .toHaveAttribute('href', '/tuyendung/app/cai-dat/tich-hop')
    expect(google.getByRole('link', { name: /trang quản lý quyền/ }))
      .toHaveAttribute('href', 'https://myaccount.google.com/permissions')

    const commitment = google.getByText(/ProCV's use and transfer/)
    expect(commitment).toHaveTextContent(GOOGLE_COMMITMENT)
    expect(commitment).toHaveAttribute('lang', 'en')
    expect(within(commitment).getByRole('link')).toHaveAttribute(
      'href', 'https://developers.google.com/terms/api-services-user-data-policy',
    )

    expect(screen.getByRole('link', { name: 'Chính sách cookie' })).toHaveAttribute('href', '/chinh-sach-cookie')
    expect(screen.getByRole('link', { name: 'Liên hệ hỗ trợ ProCV' })).toHaveAttribute('href', '/tro-giup/lien-he-ho-tro')
  })

  it('renders the policy in English with a single Limited Use commitment', () => {
    changeLocale('en', { reload: false })
    renderPolicy()

    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Google user data' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Google API Services User Data Policy' }).closest('p'))
      .toHaveTextContent(GOOGLE_COMMITMENT)
  })
})
