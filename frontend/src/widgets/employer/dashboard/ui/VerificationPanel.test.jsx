import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import VerificationPanel from './VerificationPanel'

const ALL_VERIFIED = Object.fromEntries(
  ['phone_verified', 'company_linked', 'business_doc_current', 'candidate_dpa_submitted', 'dpa_accepted'].map((key) => [key, true]),
)

function renderPanel(props) {
  return render(
    <MemoryRouter>
      <VerificationPanel jobActionTarget="/tuyendung/app/tin-tuyen-dung/tao-moi" {...props} />
    </MemoryRouter>,
  )
}

describe('VerificationPanel', () => {
  it('locks the first-job step until the workspace can post jobs', () => {
    renderPanel({ account: { verification: { phone_verified: true } }, canPostJob: false })

    const steps = screen.getByRole('list', { name: 'Các bước xác thực' })
    const locked = within(steps).getByText('Đăng tin tuyển dụng đầu tiên').closest('.vj-step')
    expect(locked).toHaveAttribute('aria-disabled', 'true')
    expect(locked.tagName).toBe('SPAN')
    expect(within(steps).getByRole('link', { name: 'Cập nhật công ty' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('1/6 bước')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trang xác thực' })).toHaveAttribute('href', '/tuyendung/app/xac-thuc-tai-khoan')
  })

  it('points to the first job once verification is done, then hides', () => {
    const { rerender } = renderPanel({ account: { verification: ALL_VERIFIED }, canPostJob: true })
    expect(screen.getByRole('link', { name: 'Đăng tin tuyển dụng đầu tiên' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')

    rerender(
      <MemoryRouter>
        <VerificationPanel canPostJob account={{ verification: { ...ALL_VERIFIED, first_job_posted: true } }} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('list', { name: 'Các bước xác thực' })).not.toBeInTheDocument()
  })
})
