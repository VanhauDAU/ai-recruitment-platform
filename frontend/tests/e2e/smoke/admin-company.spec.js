import { expect, test } from '@playwright/test'

const adminUser = {
  public_id: 'usr_root',
  email: 'root@example.com',
  full_name: 'System Admin',
  role: 'admin',
  status: 'active',
  admin_access: { is_superuser: true },
}

// Trên thiết bị di động thanh tab chỉ cuộn ngang, tab tràn nằm ngoài khung nhìn.
// Chọn bằng bàn phím: focus cuộn tab vào khung nhìn, Enter kích hoạt tab.
async function selectTab(page, name) {
  await page.getByRole('tab', { name, exact: true }).focus()
  await page.keyboard.press('Enter')
}

const company = {
  public_id: 'co_alpha',
  company_name: 'Công ty Alpha',
  trade_name: 'Alpha',
  logo_url: '',
  business_type: 'enterprise',
  business_type_label: 'Doanh nghiệp',
  tax_code: '0101234567',
  owners: [{
    public_id: 'rec_owner',
    user_public_id: 'usr_owner',
    full_name: 'Owner chính',
    email: 'owner@alpha.example',
  }],
  recruiter_count: 2,
  owner_count: 1,
  has_eligible_owner: true,
  member_count: 1,
  pending_update_count: 1,
  recruiter_verification_summary: {
    none: 1,
    draft: 0,
    pending: 0,
    changes_requested: 0,
    approved: 1,
    rejected: 0,
  },
  website_url: 'https://alpha.example',
  email: 'contact@alpha.example',
  phone: '0901234567',
  address: 'Hà Nội',
  company_size: '25-99',
  company_size_label: '25 - 99 nhân viên',
  description: '<p>Công ty <strong>công nghệ</strong></p><script>window.bad = true</script>',
  industries: [{ id: 1, name: 'Công nghệ', slug: 'cong-nghe', is_primary: true }],
  created_by: {
    public_id: 'usr_owner',
    full_name: 'Owner chính',
    email: 'owner@alpha.example',
  },
  images: [],
  created_at: '2026-07-01T00:00:00Z',
  updated_at: '2026-07-02T00:00:00Z',
}

test('admin company directory: sidebar navigation, detail and owner roster', { tag: '@responsive' }, async ({
  page,
}, testInfo) => {
  const usesDrawer = testInfo.project.name !== 'desktop-chromium'
  let companyJobsRequest
  await page.route(/^http:\/\/(?:localhost|127\.0\.0\.1):(?:5173|8000)\/api\//, async (route) => {
    const requestUrl = new URL(route.request().url())
    const path = requestUrl.pathname
    if (path === '/api/admin/jobs/moderation/') companyJobsRequest = requestUrl
    const body = path === '/api/auth/refresh/'
      ? { access: 'e2e-access' }
      : path === '/api/auth/me/'
        ? adminUser
        : path === '/api/admin/companies/'
          ? { count: 1, next: null, previous: null, results: [company] }
          : path === '/api/admin/companies/co_alpha/'
            ? company
            : path === '/api/admin/companies/co_alpha/recruiters/'
              ? {
                  count: 1,
                  next: null,
                  previous: null,
                  results: [{
                    public_id: 'rec_owner',
                    account: {
                      public_id: 'usr_owner',
                      full_name: 'Owner chính',
                      email: 'owner@alpha.example',
                      avatar_url: '',
                      status: 'active',
                      email_verified: true,
                      is_deleted: false,
                    },
                    company_role: 'owner',
                    company_role_label: 'Người tạo công ty',
                    position_title: 'HR Manager',
                    contact_phone: '0901111111',
                    phone_verified: true,
                    onboarding_completed: true,
                    verification: {
                      public_id: 'evc_owner',
                      status: 'approved',
                      status_label: 'Đã xác thực',
                    },
                    created_at: '2026-07-01T00:00:00Z',
                  }],
                }
              : path === '/api/admin/company-update-requests/'
                ? { count: 0, next: null, previous: null, results: [] }
                : path === '/api/admin/jobs/moderation/'
                  ? {
                      count: 1,
                      next: null,
                      previous: null,
                      results: [{
                        public_id: 'job_alpha',
                        title: 'Backend Engineer',
                        employer_name: 'Owner chính',
                        employer_email: 'owner@alpha.example',
                        status: 'active',
                        status_label: 'Đang tuyển',
                        is_expired: false,
                        policy_hold: '',
                        moderation_hold: '',
                        deadline: '2026-08-30',
                        submitted_at: '2026-08-01T08:00:00Z',
                        application_count: 4,
                        view_count: 25,
                        pending_report_count: 0,
                        updated_at: '2026-08-02T08:00:00Z',
                      }],
                    }
                : path === '/api/public/privacy/consent/'
                ? {
                    consent: {
                      necessary: true,
                      preferences: false,
                      analytics: false,
                      marketing: false,
                    },
                  }
                : {}
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(body),
    })
  })

  await page.goto('/quan-tri/cong-ty')
  await expect(page.getByRole('heading', { name: 'Công ty', exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Danh sách công ty' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByRole('columnheader', { name: 'Hồ sơ pháp nhân' })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Lọc trạng thái công ty' })).toHaveCount(0)
  // Chưa có logo: ô logo hiện chữ cái thay thế ("A") thay vì ảnh.
  const content = page.getByTestId('workspace-content')
  await expect(content.getByText('A', { exact: true })).toBeVisible()
  await expect(content.locator('img')).toHaveCount(0)

  // Two-level sidebar: the open group lists its pages as plain links.
  if (usesDrawer) await page.getByRole('button', { name: 'Mở menu' }).click()
  const navigation = usesDrawer
    ? page.getByRole('dialog').getByRole('navigation', { name: 'Mục' })
    : page.getByTestId('workspace-sidebar').getByRole('navigation', { name: 'Mục' })
  await expect(navigation.getByRole('button', { name: 'Doanh nghiệp' }))
    .toHaveAttribute('aria-expanded', 'true')
  await expect(navigation.getByText('Thành viên')).toHaveCount(0)
  const companyListLink = navigation.getByRole('link', { name: 'Công ty', exact: true })
  await expect(companyListLink).toHaveAttribute('aria-current', 'page')
  await companyListLink.click()

  await page.getByRole('button', { name: /Công ty Alpha/ }).click()
  await expect(page).toHaveURL('/quan-tri/cong-ty/co_alpha')
  await expect(page.getByRole('heading', { name: 'Công ty Alpha' })).toBeVisible()
  await expect(content.locator('strong', { hasText: 'công nghệ' })).toBeVisible()
  await expect(content.locator('script')).toHaveCount(0)
  expect(await page.evaluate(() => window.bad)).toBeUndefined()
  await page.getByRole('tab', { name: 'Xác thực NTD' }).click()
  await expect(content.getByText('Xác thực nhà tuyển dụng')).toBeVisible()
  await expect(page.getByText('Trạng thái pháp lý công ty')).toHaveCount(0)
  await page.getByRole('tab', { name: /Nhà tuyển dụng/ }).click()
  await expect(page.getByText('HR Manager')).toBeVisible()
  const recruiters = page.getByRole('tabpanel', { name: 'Nhà tuyển dụng (2)' })
  // Không có ảnh đại diện: chữ cái thay thế của "Owner chính".
  await expect(recruiters.getByText('C', { exact: true })).toBeVisible()
  await expect(recruiters.getByText('Đã xác thực', { exact: true })).toBeVisible()
  await selectTab(page, 'Tin tuyển dụng')
  await expect(page.getByText('Backend Engineer', { exact: true })).toBeVisible()
  await expect.poll(() => companyJobsRequest?.searchParams.get('company')).toBe('co_alpha')
  expect(companyJobsRequest.searchParams.get('ordering')).toBe('-created_at')
  // Dưới 640px DataTable đổi sang thẻ (không có tiêu đề cột); thứ tự đã kiểm qua request.
  if (testInfo.project.name !== 'mobile-chromium') {
    await expect(page.getByRole('columnheader', { name: 'Tạo lúc' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  }

  await page.goto('/quan-tri/cong-ty?tab=updates&company=co_alpha')
  await expect(page.getByRole('tab', { name: 'Yêu cầu cập nhật' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByRole('searchbox', { name: 'Tìm yêu cầu cập nhật' })).toBeVisible()
  await expect(page.getByText('Ưu tiên yêu cầu có thay đổi pháp lý')).toBeVisible()
  await expect(page.locator('html')).toHaveJSProperty(
    'scrollWidth',
    await page.locator('html').evaluate((element) => element.clientWidth),
  )
})
