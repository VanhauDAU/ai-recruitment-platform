import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import EmployerVerificationChecklist from './EmployerVerificationChecklist'

vi.mock('@/entities/account/session', () => ({
  useSession: () => ({ user: { has_usable_password: true } }),
}))
vi.mock('@/entities/system/site-settings', async (importOriginal) => ({
  ...await importOriginal(),
  useSiteSettings: () => ({ settings: {}, siteName: 'ProCV' }),
}))

describe('EmployerVerificationChecklist', () => {
  it('shows a clock icon and arrow link for submitted documents still pending admin review', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{ onboarding: { business_doc_submitted: true, business_doc_current: true, business_doc_approved: false } }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    const title = screen.getByText('Nộp giấy tờ chứng minh quyền đại diện')
    const stepRow = title.closest('.grid')

    expect(stepRow).not.toBeNull()
    expect(within(stepRow).queryByText('Hoàn tất')).not.toBeInTheDocument()
    expect(within(stepRow).getByRole('button', { name: 'Cập nhật Nộp giấy tờ chứng minh quyền đại diện' })).toBeInTheDocument()
    expect(stepRow.querySelector('.anticon-clock-circle')).toBeInTheDocument()
    expect(stepRow.querySelector('.anticon-check-circle')).not.toBeInTheDocument()
    expect(screen.getByText('Hoàn thành 20%')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(5)
    expect(screen.queryByText('Xác minh email')).not.toBeInTheDocument()
    expect(screen.queryByText('Admin duyệt tài khoản')).not.toBeInTheDocument()
  })

  it('marks the business-document step done with checkmark once approved', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{ onboarding: { business_doc_submitted: true, business_doc_current: true, business_doc_approved: true } }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    const stepRow = screen.getByText('Nộp giấy tờ chứng minh quyền đại diện').closest('.grid')

    expect(within(stepRow).getByText('Hoàn tất')).toBeInTheDocument()
    expect(stepRow.querySelector('.anticon-check-circle')).toBeInTheDocument()
  })

  it('hides 100% and shows Đang chờ duyệt label when all 5 steps are submitted but unapproved', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{
            verification_approved: false,
            onboarding: {
              phone_verified: true,
              company_linked: true,
              business_doc_submitted: true,
              business_doc_current: true,
              business_doc_approved: false,
              candidate_dpa_submitted: true,
              candidate_dpa_approved: false,
              dpa_accepted: true,
            },
            verification_case: { status: 'pending' },
          }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    const businessRow = screen.getByText('Nộp giấy tờ chứng minh quyền đại diện').closest('.grid')
    const candidateDpaRow = screen.getByText('Nộp văn bản xử lý dữ liệu ứng viên').closest('.grid')

    expect(screen.queryByText('Hoàn thành 100%')).not.toBeInTheDocument()
    expect(screen.getByText('Đang chờ duyệt')).toBeVisible()
    expect(businessRow.querySelector('.anticon-clock-circle')).toBeInTheDocument()
    expect(within(businessRow).queryByText('Hoàn tất')).not.toBeInTheDocument()
    expect(candidateDpaRow.querySelector('.anticon-clock-circle')).toBeInTheDocument()
    expect(within(candidateDpaRow).queryByText('Hoàn tất')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(5)
  })

  it('asks for new documents after the verification case expired', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{
            onboarding: { business_doc_submitted: true, business_doc_current: false, business_doc_approved: false },
            verification_case: { status: 'expired' },
          }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    const stepRow = screen.getByText('Nộp giấy tờ chứng minh quyền đại diện').closest('.grid')

    expect(within(stepRow).queryByText('Hoàn tất')).not.toBeInTheDocument()
    expect(within(stepRow).getByRole('button', { name: 'Cập nhật Nộp giấy tờ chứng minh quyền đại diện' })).toBeInTheDocument()
  })

  it('keeps the verification page focused on the checklist without duplicate status banners', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{
            onboarding: {},
            verification_case: {
              status: 'in_review',
              status_label: 'Đang thẩm định',
              revision: 2,
            },
          }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Xác thực thông tin')).toBeInTheDocument()
    expect(screen.queryByText(/Workspace/)).not.toBeInTheDocument()
    expect(screen.queryByText('Đang thẩm định')).not.toBeInTheDocument()
    expect(screen.queryByText(/Hồ sơ lần/)).not.toBeInTheDocument()
  })

  it('shows the exceptional revoked lifecycle state and its reason', () => {
    render(
      <MemoryRouter>
        <EmployerVerificationChecklist
          profile={{
            onboarding: {},
            verification_case: {
              status: 'revoked',
              decision_reason: 'Không còn đủ điều kiện xác thực.',
            },
          }}
          onContinue={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Xác thực nhà tuyển dụng đã bị thu hồi')).toBeVisible()
    expect(screen.getByText(/Không còn đủ điều kiện xác thực/)).toBeVisible()
  })

  it('appends from=verify when navigating to an incomplete step', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/tuyendung/app/xac-thuc-tai-khoan']}>
        <Routes>
          <Route
            path="/tuyendung/app/xac-thuc-tai-khoan"
            element={<EmployerVerificationChecklist profile={{ onboarding: {} }} onContinue={vi.fn()} />}
          />
          <Route
            path="/tuyendung/app/xac-thuc-so-dien-thoai"
            element={<p>Trang SĐT với luồng xác thực</p>}
          />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Cập nhật Xác thực số điện thoại' }))
    expect(screen.getByText('Trang SĐT với luồng xác thực')).toBeInTheDocument()
  })
})
