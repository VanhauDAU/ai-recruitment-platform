import { expect, test } from '@playwright/test'
import { expectAnimatedLoginButton, mockPublicApi } from './helpers'

async function openWorkspaceNav(page) {
  if (page.viewportSize().width >= 1024) return page.getByTestId('workspace-sidebar')
  await page.getByRole('button', { name: 'Mở menu', exact: true }).click()
  return page.getByRole('dialog', { name: 'Mục' })
}

async function expectNoHorizontalOverflow(page) {
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement
    const body = document.body
    return Math.max(root.scrollWidth, body?.scrollWidth || 0) - window.innerWidth
  })).toBeLessThanOrEqual(1)
}

async function expectVisibleActionBackground(locator) {
  await expect(locator).toBeVisible()
  await expect.poll(() => locator.evaluate((element) => {
    const color = getComputedStyle(element).backgroundColor
    return color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)'
  })).toBe(true)
}

async function pickOption(page, trigger, name) {
  await trigger.click()
  await page.getByRole('option', { name }).first().click()
}

const READY_EMPLOYER_READINESS = Object.freeze({
  job_workspace_ready: true,
  verification_approved: true,
  candidate_data_access: true,
  dpa_status: 'current',
  blockers: [],
})

const INCOMPLETE_EMPLOYER_READINESS = Object.freeze({
  job_workspace_ready: false,
  verification_approved: false,
  candidate_data_access: false,
  dpa_status: 'missing',
  blockers: [
    {
      code: 'phone_verification_required',
      capabilities: ['job_workspace', 'candidate_data'],
      message: 'Xác minh số điện thoại trước khi sử dụng workspace.',
      action: 'verify_phone',
    },
    {
      code: 'verification_required',
      capabilities: ['verification', 'candidate_data', 'job_approval'],
      message: 'Hồ sơ đại diện doanh nghiệp chưa được duyệt.',
      action: 'open_verification',
    },
    {
      code: 'dpa_missing',
      capabilities: ['job_workspace', 'candidate_data', 'job_approval'],
      message: 'Chưa có chấp thuận DPA.',
      action: 'accept_dpa',
    },
  ],
})

async function elementContrastRatio(locator) {
  return locator.evaluate((element) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const style = getComputedStyle(element)
    const readColor = (color, base = [255, 255, 255]) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = `rgb(${base.join(' ')})`
      context.fillRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
    }
    const background = readColor(style.backgroundColor)
    const foreground = readColor(style.color, background)
    const luminance = (rgb) => rgb
      .map((value) => value / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
    const foregroundLuminance = luminance(foreground)
    const backgroundLuminance = luminance(background)
    return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
      / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  })
}

test('employer smoke: marketing pages render', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  const isMobile = page.viewportSize().width < 1024
  const expectActiveNav = async (label) => {
    if (isMobile) {
      await expect(page.getByRole('button', { name: 'Mở menu' })).toBeVisible()
      return
    }
    await expect(page.locator('header').getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page')
  }

  await page.goto('/tuyendung')
  await expect(page.locator('header')).toBeVisible()
  await expect(page.locator('header').getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  await expectActiveNav('Trang chủ')
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/gioi-thieu')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectActiveNav('Giới thiệu')
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/lien-he')
  await expect(page.getByRole('heading', { level: 2, name: 'Thông tin liên hệ' })).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: /support@procv\.site/ })).toBeVisible()
  await expect(page.getByLabel('Họ và tên')).toHaveCount(0)
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/dich-vu')
  await expect(page.getByRole('heading', { level: 1, name: /Giải pháp toàn diện/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer privacy page and footer link to the ProCV privacy policy', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/tuyendung/chinh-sach-quyen-rieng')

  const policyLink = { name: 'Chính sách bảo mật', exact: true }
  await expect(page.locator('main').getByRole('link', policyLink)).toHaveAttribute('href', '/chinh-sach-bao-mat')
  await expect(page.locator('footer').getByRole('link', policyLink)).toHaveAttribute('href', '/chinh-sach-bao-mat')
  await expectNoHorizontalOverflow(page)
})

test('employer smoke: language switcher renders English copy', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/tuyendung/gioi-thieu')

  if (page.viewportSize().width < 640) {
    await page.getByRole('button', { name: 'Mở menu', exact: true }).click()
  }
  await page.getByRole('button', { name: /Đổi ngôn ngữ/ }).last().click()
  await page.getByRole('menuitem', { name: 'English', exact: true }).click()

  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1, name: /Matching the right people/ })).toBeVisible()
})

test('employer smoke: login loads and dashboard stays role-protected', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/tuyendung/app/dang-nhap')
  await expect(page.getByRole('heading', { name: 'Chào mừng bạn quay trở lại' })).toBeVisible()
  const googleLogin = page.getByRole('button', { name: 'Đăng nhập bằng Google' })
  await page.locator('html').evaluate((root) => root.classList.add('dark'))
  await expect(googleLogin).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect.poll(() => elementContrastRatio(googleLogin)).toBeGreaterThanOrEqual(4.5)
  if (page.viewportSize().width >= 1024) {
    await googleLogin.hover()
    await expect.poll(() => elementContrastRatio(googleLogin)).toBeGreaterThanOrEqual(4.5)
  }
  await expectAnimatedLoginButton(page)
  await expectNoHorizontalOverflow(page)
  if (page.viewportSize().width < 640) {
    const [emailBox, googleBox] = await Promise.all([page.getByLabel('Email', { exact: true }).boundingBox(), googleLogin.boundingBox()])
    expect(emailBox.y).toBeLessThan(googleBox.y)
  }

  await page.goto('/tuyendung/app/tong-quan')
  await expect(page).toHaveURL(/\/tuyendung\/app\/dang-nhap\?returnUrl=/)
})

test('employer auth: registration has employer fields and consent-gated Google signup', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await page.route('http://localhost:8000/api/auth/register/email-availability/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ available: true }) })
  })
  await page.goto('/tuyendung/app/dang-ky')

  await expect(page.getByRole('heading', { name: 'Đăng ký tài khoản Nhà tuyển dụng' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await expect(page.getByLabel('Các bước tạo tài khoản')).toHaveCount(0)
  const rulesToggle = page.getByRole('button', { name: 'Quy định' })
  const rulesContent = page.getByText(/không cho phép một người dùng tạo nhiều tài khoản nhà tuyển dụng/)
  const isPhone = page.viewportSize().width < 640
  await expect(rulesToggle).toHaveAttribute('aria-expanded', isPhone ? 'false' : 'true')
  await expect(rulesContent).toHaveCount(isPhone ? 0 : 1)
  await rulesToggle.click()
  await expect(rulesToggle).toHaveAttribute('aria-expanded', isPhone ? 'true' : 'false')
  await expect(rulesContent).toHaveCount(isPhone ? 1 : 0)
  await expect(page.getByRole('link', { name: 'Đăng nhập ngay' })).toBeVisible()
  await expect(page.getByText('Bước 1/2')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tạo thông tin đăng nhập' })).toBeVisible()
  await expect(page.getByLabel('Họ và tên')).toHaveCount(0)
  await expect(page.getByText('Trường hợp bạn đăng ký tài khoản bằng email không phải email tên miền công ty, một số dịch vụ trên tài khoản có thể sẽ bị giới hạn quyền mua hoặc sử dụng.')).toBeVisible()

  const googleSignup = page.getByRole('button', { name: 'Đăng ký bằng Google' })
  await expect(googleSignup).toBeDisabled()
  await page.getByRole('checkbox').first().check()
  await expect(googleSignup).toBeEnabled()

  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect(page.getByText('Vui lòng nhập email')).toBeVisible()

  await page.getByLabel('Email đăng nhập').fill('hr@example.com')
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Password1')
  await expect(page.getByText('Mật khẩu trung bình')).toBeVisible()
  await expect(page.getByLabel('Điều kiện mật khẩu').getByText('Có ít nhất 1 ký tự đặc biệt (!, @, #, ...)')).toBeVisible()
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Password@1')
  await expect(page.getByText('Mật khẩu mạnh')).toBeVisible()
  await page.getByLabel('Nhập lại mật khẩu').fill('Password@1')
  await expect(page.getByLabel('Điều kiện mật khẩu')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tiếp tục' }).click()

  await expect(page.getByRole('heading', { name: 'Thông tin nhà tuyển dụng' })).toBeVisible()
  await expect(page.getByText('Bước 2/2')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tạo thông tin đăng nhập' })).toHaveCount(0)
  await expect(page.getByLabel('Họ và tên')).toBeVisible()
  await expect(page.getByLabel('Số điện thoại cá nhân')).toBeVisible()
  await expect(page.getByLabel('Tên công ty')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Quay lại' })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/quen-mat-khau')
  await expect(page.getByRole('heading', { name: 'Quên mật khẩu?' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quay lại đăng nhập' }).last()).toHaveAttribute('href', '/tuyendung/app/dang-nhap')
  await expectNoHorizontalOverflow(page)
})

async function setEmployerSession(page, overrides = {}) {
  await page.route('**/api/employer/company/domain-claims/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  await page.route('**/api/auth/refresh/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ access: 'e2e-access' }),
    })
  })
  await page.route('**/api/auth/me/', async (route) => {
    const currentOverrides = typeof overrides === 'function' ? overrides() : overrides
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'usr_test', email: 'hr@example.com', role: 'employer', full_name: 'Nguyễn An',
        has_usable_password: true,
        email_verified: false, employer_onboarding_required: true,
        employer_onboarding_step: 'email_verification',
        ...currentOverrides,
      }),
    })
  })
}

test('employer domain verification creates a one-time DNS challenge responsively', { tag: '@responsive' }, async ({ page }) => {
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('**/api/public/privacy/consent/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      consent: { necessary: true, preferences: false, analytics: false, marketing: false },
    }) })
  })
  await page.route('**/api/employer/me/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      public_id: 'rec_domain',
      ...INCOMPLETE_EMPLOYER_READINESS,
      company: { public_id: 'cmp_domain', company_name: 'Công ty Domain' },
      onboarding: {
        email_verified: true,
        phone_verified: true,
        company_linked: true,
        business_doc_approved: true,
        representative_verified: true,
        dpa_accepted: true,
      },
      verification_case: { status: 'approved' },
      account_verification: { level: 3, verified_job_quota_eligible: true },
      badge_eligibility: {
        verified: false,
        minimum_account_months: 6,
        eligible_at: null,
        criteria: [
          { key: 'email_domain_verified', label: 'Email tên miền công ty đã được xác minh', passed: false, action: 'verify_domain' },
        ],
      },
    }) })
  })
  await page.route('**/api/employer/company/domain-claims/', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
        public_id: 'dmc_e2e',
        domain: 'company.vn',
        method: 'dns_txt',
        status: 'pending',
        txt_name: '_procv-verification.company.vn',
        txt_value: 'procv-verification=e2e-secret',
        lock_version: 1,
        allowed_actions: ['verify', 'rotate', 'request_manual_review'],
      }) })
      return
    }
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })

  await page.goto('/tuyendung/app/cai-dat/thong-tin-tai-khoan?tab=domain')

  await expect(page.getByRole('heading', { name: 'Xác minh tên miền công ty' })).toBeVisible()
  await expect(page.getByText('Tên miền công ty chưa được xác minh')).toBeVisible()
  await page.getByRole('button', { name: 'Tạo mã xác minh' }).click()
  await expect(page.getByText('company.vn', { exact: true })).toBeVisible()
  await expect(page.getByText('procv-verification=e2e-secret')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kiểm tra DNS' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer social connections list one card per network responsively', { tag: '@responsive' }, async ({ page }) => {
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('**/api/employer/me/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ public_id: 'rec_social', ...READY_EMPLOYER_READINESS }) })
  })
  await page.route('**/api/employer/social/networks/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{
      key: 'facebook_page',
      platform: 'Facebook',
      label: 'Fanpage Facebook',
      channel_kind: 'facebook_page',
      capabilities: { max_chars: 5000, max_images: 4, requires_image: false, supports_delete: true },
      simulated: true,
    }]) })
  })
  await page.route('**/api/employer/social/connections/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{
      public_id: 'soc_e2e',
      network: 'facebook_page',
      network_label: 'Fanpage Facebook',
      simulated: true,
      account_id: 'fake-facebook_page-1',
      account_name: 'Tuyển dụng Công ty ProCV có tên rất dài để thử cắt chữ trên điện thoại',
      account_picture_url: '',
      status: 'connected',
      status_label: 'Đang kết nối',
    }]) })
  })

  await page.route('**/api/employer/integrations/google/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      available: true,
      connected: true,
      status: 'connected',
      email: 'tuyendung.congty.procv@gmail.com',
      connected_at: '2026-12-13T03:00:00Z',
    }) })
  })

  await page.goto('/tuyendung/app/cai-dat/tich-hop')

  const google = page.getByRole('region', { name: 'Google Meet' })
  await expect(google.getByText(/tuyendung\.congty\.procv@gmail\.com/)).toBeVisible()
  await expect(google.getByRole('button', { name: 'Ngắt kết nối' })).toBeVisible()
  const card = page.getByRole('region', { name: 'Fanpage Facebook' })
  await expect(card).toBeVisible()
  await expect(card.getByText('Giả lập, không đăng lên Facebook thật')).toBeVisible()
  await expect(card.getByText('Đang kết nối')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Kết nối thêm' })).toBeVisible()
  await expect(card.getByRole('button', { name: /^Ngắt kết nối Tuyển dụng Công ty ProCV/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer auth: unverified session is redirected to account verification', async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page)

  await page.goto('/tuyendung/app/tong-quan')

  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-email$/)
  await expect(page.getByRole('heading', { name: 'Xác thực địa chỉ email' })).toBeVisible()
  await expect(page.getByText('hr@example.com')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gửi email xác thực' })).toBeVisible()
})

test('employer auth: legacy verification link keeps its token', async ({ page }) => {
  await mockPublicApi(page)
  let submittedToken = null
  await page.route('http://localhost:8000/api/auth/verify/confirm/', async (route) => {
    submittedToken = route.request().postDataJSON()?.token
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Xác thực email thành công.' }),
    })
  })

  await page.goto('/tuyendung/app/account/verify?token=legacy-email-token')

  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-email\?token=legacy-email-token$/)
  await expect.poll(() => submittedToken).toBe('legacy-email-token')
  await expect(page.getByRole('heading', { name: 'Xác thực thành công!' })).toBeVisible()
})

test('employer workspace: verification actions stay inside the 100vh app shell', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    has_usable_password: false,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_test',
        ...INCOMPLETE_EMPLOYER_READINESS,
        dpa_policy: {
          available: true,
          policy_version: 'test-dpa-v1',
          document_sha256: 'a'.repeat(64),
          document_url: 'https://example.test/dpa/test-dpa-v1',
        },
        company: null,
        contact_phone: '0912345678',
        onboarding: {
          phone_verified: false,
          company_linked: false,
          business_doc_submitted: false,
          candidate_dpa_submitted: false,
          dpa_accepted: false,
          first_job_posted: false,
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/industries/all/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })

  await page.goto('/tuyendung/app/xac-thuc-tai-khoan')

  const workspace = page.getByTestId('employer-workspace')
  await expect(workspace).toBeVisible()
  await expect(workspace).toHaveCSS('height', `${page.viewportSize().height}px`)
  await expect(page.getByTestId('workspace-topbar')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await expect(page.getByRole('heading', { name: 'Xác thực số điện thoại' }).first()).toBeVisible()
  const nav = await openWorkspaceNav(page)
  await expect(nav.getByRole('link', { name: 'Bảng tin' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Cài đặt tài khoản', exact: true })).toHaveAttribute('href', '/tuyendung/app/cai-dat/thong-tin-tai-khoan')
  await expect(nav.getByRole('link', { name: 'Thông báo hệ thống' })).toBeVisible()
  const cvGroup = nav.getByRole('button', { name: 'Mục con của Quản lý CV', exact: true })
  await cvGroup.click()
  await expect(cvGroup).toHaveAttribute('aria-expanded', 'true')
  if (page.viewportSize().width < 1024) {
    await page.getByRole('button', { name: 'Đóng menu', exact: true }).click()
  }
  await expect(page.getByText('Xác thực địa chỉ email')).toHaveCount(0)
  await page.getByRole('link', { name: 'Cập nhật Xác thực số điện thoại' }).click()
  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-so-dien-thoai\?from=verify$/)
  await expect(page.getByRole('button', { name: 'Gửi mã SMS' })).toBeEnabled()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/cai-dat/cong-ty?update=true')
  await expect(page.getByRole('radio', { name: /Tìm kiếm thông tin công ty/ })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Tạo công ty mới/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/cai-dat/giay-phep-kinh-doanh')
  const businessRegistrationRadio = page.getByRole('radio', { name: 'Giấy đăng ký doanh nghiệp hoặc Giấy tờ tương đương khác' })
  const authorizationRadio = page.getByRole('radio', { name: 'Giấy ủy quyền và Giấy tờ định danh' })
  await expect(businessRegistrationRadio).toBeChecked()
  await expect(page.getByRole('img', { name: 'Minh họa giấy chứng nhận đăng ký doanh nghiệp' })).toHaveAttribute('src', '/images/employer/business-registration-sample.jpg')
  const [businessBox, authorizationBox] = [await businessRegistrationRadio.boundingBox(), await authorizationRadio.boundingBox()]
  expect(authorizationBox.y > businessBox.y || authorizationBox.x > businessBox.x).toBe(true)

  await authorizationRadio.check()
  const authorizationHeading = page.getByRole('heading', { name: 'Giấy ủy quyền *' })
  await expect(authorizationHeading).toBeVisible()
  expect((await authorizationHeading.boundingBox()).y).toBeGreaterThan((await authorizationRadio.boundingBox()).y)
  await expect(page.getByRole('img', { name: 'Minh họa giấy ủy quyền' })).toHaveAttribute('src', '/images/employer/authorization-sample.jpg')
  await expect(page.getByRole('img', { name: 'Minh họa căn cước công dân hoặc hộ chiếu' })).toHaveAttribute('src', '/images/employer/identity-sample.jpg')
  const [authorizationInput, identityInput] = await page.locator('input[type="file"]').all()
  await expect(authorizationInput).not.toHaveAttribute('multiple', '')
  await expect(identityInput).toHaveAttribute('multiple', '')
  await identityInput.setInputFiles([
    {
      name: 'cccd-mat-truoc.png',
      mimeType: 'image/png',
      buffer: Buffer.from('identity-front'),
    },
    {
      name: 'cccd-mat-sau.png',
      mimeType: 'image/png',
      buffer: Buffer.from('identity-back'),
    },
  ])
  await expect(page.getByRole('button', { name: 'Xem trước tệp cccd-mat-truoc.png' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xem trước tệp cccd-mat-sau.png' })).toBeVisible()
  await page.getByRole('button', { name: 'Xem trước tệp cccd-mat-truoc.png' }).click()
  await expect(page.getByRole('dialog')).toContainText('cccd-mat-truoc.png')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/cai-dat/bao-ve-du-lieu-ca-nhan')
  await expect(page.getByRole('heading', { name: /giữa Ứng viên - Nhà tuyển dụng/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Tải mẫu văn bản/ })).toHaveAttribute('href', '/documents/procv-mau-thong-bao-xu-ly-dlcn-ung-vien.docx')
  const dpaFileInput = page.locator('input[type="file"]')
  await dpaFileInput.setInputFiles({
    name: 'thoa-thuan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-candidate-agreement'),
  })
  await page.getByRole('button', { name: 'Xem trước tệp thoa-thuan.pdf' }).click()
  await expect(page.getByRole('dialog')).toContainText('thoa-thuan.pdf')
  await page.keyboard.press('Escape')
  await page.getByRole('checkbox', { name: /Tôi cam đoan văn bản này/i }).check()
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeEnabled()
  await page.getByRole('checkbox', { name: /Xác nhận đồng ý với các điều khoản/i }).check()
  await expect(page.getByRole('button', { name: 'Xác nhận' })).toBeEnabled()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/cai-dat/chung')
  await expect(page.getByText('Hồ sơ ứng tuyển mới', { exact: true })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/tong-quan')
  await expect(page.getByRole('heading', { name: /Xin chào, Nguyễn An/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  const sidebarAccountLink = (await openWorkspaceNav(page)).getByRole('link', { name: 'Thông tin tài khoản' })
  await expect(sidebarAccountLink).toHaveAttribute('href', '/tuyendung/app/cai-dat/thong-tin-tai-khoan')
  await sidebarAccountLink.click()
  await expect(page).toHaveURL(/\/tuyendung\/app\/cai-dat\/thong-tin-tai-khoan$/)
  await expect(page).toHaveTitle('Thông tin tài khoản | ProCV cho Nhà tuyển dụng')
  await expect(page.getByRole('heading', { name: 'Thông tin tài khoản', exact: true })).toBeVisible()
  await expect(page.getByLabel('Họ và tên')).toHaveValue('Nguyễn An')
  await expect(page.getByRole('button', { name: 'Cập nhật' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer dashboard: metrics, funnel and action buttons stay visible and responsive', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_dashboard',
        ...READY_EMPLOYER_READINESS,
        onboarding: {
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: true,
          candidate_dpa_submitted: true,
          dpa_accepted: true,
          verification_completed: true,
          first_job_posted: false,
        },
      }),
    })
  })

  await page.route('http://localhost:8000/api/public/site/banners/**', async (route) => {
    await route.fulfill({
      json: ['Ưu đãi Tết', 'Gói Top Max', 'Tìm CV'].map((title, index) => ({
        id: index + 1,
        kind: 'image',
        title,
        image_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
        cta_url: `https://procv.site/uu-dai/${index + 1}`,
      })),
    })
  })

  await page.goto('/tuyendung/app/tong-quan')

  await expect(page.getByRole('heading', { name: /Xin chào, Nguyễn An/ })).toBeVisible()
  const promoBanners = page.getByRole('region', { name: 'Banner nổi bật' })
  const firstBanner = promoBanners.getByRole('link', { name: 'Ưu đãi Tết' })
  await expect(firstBanner).toBeVisible()
  await expect(firstBanner).toHaveAttribute('target', '_blank')
  await expect(promoBanners.getByRole('link')).toHaveCount(page.viewportSize().width >= 768 ? 2 : 1)
  await expect(page.getByLabel('Số liệu tuyển dụng')).toContainText('Phỏng vấn sắp tới')
  await expect(page.getByRole('heading', { name: 'Phễu tuyển dụng' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Phễu tuyển dụng' }).getByRole('listitem').first()).toContainText('Nhận hồ sơ: 0')

  const dashboardPrimaryAction = page.getByRole('link', { name: /Đăng tin mới/ }).first()
  const dashboardSecondaryAction = page.getByRole('link', { name: /Quản lý hồ sơ/ })
  await expectVisibleActionBackground(dashboardPrimaryAction)
  await expectVisibleActionBackground(dashboardSecondaryAction)
  if (page.viewportSize().width >= 1024) {
    await dashboardPrimaryAction.hover()
    await expectVisibleActionBackground(dashboardPrimaryAction)
    await dashboardSecondaryAction.hover()
    await expectVisibleActionBackground(dashboardSecondaryAction)
  }
  await expectNoHorizontalOverflow(page)
})

test('employer company settings: a new member sees only the personal request state', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_new_member',
        company_role: 'member',
        onboarding: { company_linked: true },
        company: {
          public_id: 'co_shared',
          company_name: 'Công ty dùng chung',
          tax_code: '0101234567',
          industries_detail: [],
          images: [],
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/industries/all/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  await page.route('http://localhost:8000/api/employer/company/catalogs/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ business_types: [], company_sizes: [], markets: [], target_customers: [] }),
    })
  })
  const requestedScopes = []
  await page.route(/http:\/\/localhost:8000\/api\/employer\/company\/update-requests\/(?:\?.*)?$/, async (route) => {
    const scope = new URL(route.request().url()).searchParams.get('scope')
    requestedScopes.push(scope)
    await route.fulfill({
      contentType: 'application/json',
      body: '[]',
    })
  })

  await page.goto('/tuyendung/app/cai-dat/cong-ty')

  const mineRequest = page.getByRole('region', { name: 'Yêu cầu của tôi' })
  await expect(mineRequest.getByRole('button', { name: /Tạo yêu cầu/ })).toBeEnabled()
  await expect(mineRequest.getByText(/Ngày gửi gần nhất/)).toHaveCount(0)
  await expect(mineRequest.getByText('Đang xử lý', { exact: true })).toHaveCount(0)

  await expect(page.getByRole('region', { name: 'Lịch sử yêu cầu chỉnh sửa công ty' }))
    .toHaveCount(0)
  await expect(page.getByText('Lịch sử yêu cầu của công ty')).toHaveCount(0)
  await expect.poll(() => requestedScopes).toEqual(['mine'])
  await expectNoHorizontalOverflow(page)
})

test('employer business license: personal scope keeps the summary and displayed file consistent', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_business_scope',
        company_role: 'owner',
        onboarding: { company_linked: true, business_doc_submitted: true },
        company: { public_id: 'co_business_scope', company_name: 'Công ty phạm vi chuẩn' },
      }),
    })
  })
  let requestedScope = null
  await page.route(/http:\/\/localhost:8000\/api\/employer\/company\/documents\/(?:\?.*)?$/, async (route) => {
    requestedScope = new URL(route.request().url()).searchParams.get('scope')
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          public_id: 'doc_current_approved',
          doc_type: 'business_registration',
          file_name: 'gpkd-hien-tai.pdf',
          is_current: true,
          status: 'approved',
        },
        {
          id: 2,
          public_id: 'doc_unrelated_rejected',
          doc_type: 'business_registration',
          file_name: 'gpkd-khong-thuoc-ho-so.pdf',
          is_current: true,
          status: 'rejected',
        },
      ]),
    })
  })

  await page.goto('/tuyendung/app/cai-dat/giay-phep-kinh-doanh')

  await expect.poll(() => requestedScope).toBe('mine')
  await expect(page.getByText('Đã duyệt')).toHaveCount(2)
  await expect(page.getByText('Có file bị từ chối')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Xem tệp đã nộp: Giấy đăng ký doanh nghiệp' }))
    .toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer company settings: document revision request shows reason and replacement action', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_revision',
        company_role: 'owner',
        onboarding: { company_linked: true, verification_completed: true },
        company: {
          public_id: 'co_revision',
          company_name: 'FPT Software',
          trade_name: 'FPT Software',
          trade_name_same_as_registered: true,
          tax_code: '0101234567',
          industries_detail: [{ id: 1, name: 'IT - Phần mềm', is_primary: true }],
          images: [],
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/industries/all/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{ id: 1, name: 'IT - Phần mềm' }]),
    })
  })
  await page.route('http://localhost:8000/api/employer/company/catalogs/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        business_types: [{ value: 'enterprise', label: 'Doanh nghiệp' }],
        company_sizes: [], markets: [], target_customers: [],
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/company/documents/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/company\/update-requests\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{
        public_id: 'cur_revision',
        status: 'pending',
        proof_type: 'business_registration',
        reason: 'Đổi tên theo đăng ký mới',
        changes: { company_name: 'FPT Software 2' },
        submitted_at: '2026-07-27T00:00:00Z',
        requested_by_summary: { public_id: 'usr_revision', display_name: 'Nguyễn An' },
        documents: [{
          id: 12,
          public_id: 'doc_revision',
          doc_type: 'business_registration',
          doc_type_label: 'Giấy đăng ký doanh nghiệp',
          is_current: true,
          status: 'changes_requested',
          status_label: 'Cần bổ sung',
          review_note: 'Ảnh bị mờ, vui lòng tải bản rõ đủ bốn góc.',
        }],
      }]),
    })
  })

  await page.goto('/tuyendung/app/cai-dat/cong-ty')

  await expect(page.getByText('Quản trị viên yêu cầu bổ sung giấy tờ')).toBeVisible()
  await expect(page.getByText('Ảnh bị mờ, vui lòng tải bản rõ đủ bốn góc.')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Bổ sung giấy tờ ngay' }).click()
  await expect(page).toHaveURL(/\?update=true/)
  await expect(page.getByText('Yêu cầu này cần bổ sung giấy tờ')).toBeVisible()
  await page.getByRole('button', { name: 'Chọn giấy tờ thay thế' }).click()
  const dialog = page.getByRole('dialog', { name: 'Xác nhận thay đổi thông tin pháp lý' })
  await expect(dialog.getByText('Giấy tờ trước chưa đạt yêu cầu')).toBeVisible()
  await expect(dialog.getByText('Chọn giấy đăng ký doanh nghiệp', { exact: true })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer workspace: completed verification redirects away from the checklist while keeping the first-job action separate', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_verified',
        ...READY_EMPLOYER_READINESS,
        onboarding: {
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: true,
          candidate_dpa_submitted: true,
          dpa_accepted: true,
          verification_completed: true,
          first_job_posted: false,
        },
      }),
    })
  })

  await page.goto('/tuyendung/app/xac-thuc-tai-khoan')

  await expect(page).toHaveURL(/\/tuyendung\/app\/tong-quan$/)
  await expect(page.getByRole('heading', { name: /Xin chào, Nguyễn An/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Xác thực thông tin' })).toHaveCount(0)
  const steps = page.getByRole('list', { name: 'Các bước xác thực' })
  await expect(steps.getByRole('link')).toHaveCount(6)
  await expect(steps.getByRole('link', { name: 'Đăng tin tuyển dụng đầu tiên' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
  await expect(page.getByRole('link', { name: /Đăng tin mới/ }).first()).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
  await expectNoHorizontalOverflow(page)
})

test('employer workspace: submitted 5/5 verification shows pending-review label instead of 100%', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_pending_review',
        ...INCOMPLETE_EMPLOYER_READINESS,
        job_workspace_ready: true,
        verification_approved: false,
        candidate_data_access: false,
        dpa_status: 'current',
        blockers: [
          {
            code: 'verification_required',
            capabilities: ['verification', 'candidate_data', 'job_approval'],
            message: 'Hồ sơ đại diện doanh nghiệp chưa được duyệt.',
            action: 'open_verification',
          },
        ],
        onboarding: {
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: true,
          business_doc_current: true,
          candidate_dpa_submitted: true,
          dpa_accepted: true,
          verification_completed: false,
          first_job_posted: false,
        },
        verification_case: {
          status: 'pending',
          status_label: 'Chờ duyệt',
        },
      }),
    })
  })

  await page.goto('/tuyendung/app/xac-thuc-tai-khoan')

  await expect(page.getByText('Hoàn thành 100%')).toHaveCount(0)
  await expect(page.getByText('Đang chờ duyệt', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(5)
  await expectNoHorizontalOverflow(page)
})

test('employer workspace: an incomplete account cannot access recruitment operations', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_incomplete',
        ...INCOMPLETE_EMPLOYER_READINESS,
        onboarding: {
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: false,
          candidate_dpa_submitted: false,
          dpa_accepted: false,
          verification_completed: false,
        },
      }),
    })
  })

  await page.goto('/tuyendung/app/tin-tuyen-dung')

  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-tai-khoan$/)
  await expect(page.getByText('Xác thực thông tin')).toBeVisible()
  await expect(page.getByText('Workspace tuyển dụng chưa sẵn sàng')).toHaveCount(0)

  await page.goto('/tuyendung/app/chien-dich')

  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-tai-khoan$/)
  await expect(page.getByText('Xác thực thông tin')).toBeVisible()
  await expect(page.getByText('Workspace tuyển dụng chưa sẵn sàng')).toHaveCount(0)
  await expectNoHorizontalOverflow(page)
})

test('employer jobs: compact list keeps candidate previews and contextual actions usable', { tag: '@responsive' }, async ({ page }) => {
  let lastJobsQuery = new URLSearchParams()
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_verified',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  const avatar = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiI+PHJlY3QgZmlsbD0iIzBmNzY2ZSIgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIi8+PC9zdmc+'
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/\?.*/, async (route) => {
    lastJobsQuery = new URL(route.request().url()).searchParams
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        count: 2,
        next: null,
        previous: null,
        status_counts: { all: 2, active: 1, hidden: 0, draft: 1, expired: 0, closed: 0 },
        results: [
          {
            public_id: 'jb_compact',
            title: 'Kỹ sư Frontend React',
            status: 'active',
            effective_state: 'active',
            is_expired: false,
            campaign: 'camp_product',
            campaign_name: 'Tuyển đội ngũ sản phẩm',
            locations_detail: [{ id: 1, name: 'Đà Nẵng' }],
            employment_type: 'full_time',
            deadline: '2026-08-31',
            application_count: 3,
            candidate_count: 2,
            unviewed_application_count: 1,
            candidate_previews: [
              {
                public_id: 'candidate_1',
                application_public_id: 'app_latest',
                full_name: 'Nguyễn Minh Anh',
                avatar_url: avatar,
                cv_title: 'Frontend CV 2026',
              },
              {
                public_id: 'candidate_2',
                application_public_id: 'app_second',
                full_name: 'Trần Hải Nam',
                avatar_url: '',
                cv_title: 'React CV',
              },
            ],
            view_count: 36,
            updated_at: '2026-08-01T08:00:00Z',
          },
          {
            public_id: 'jb_draft',
            title: 'Backend Engineer',
            status: 'draft',
            effective_state: 'draft',
            is_expired: false,
            locations_detail: [],
            deadline: null,
            application_count: 0,
            candidate_count: 0,
            candidate_previews: [],
            view_count: 0,
            updated_at: '2026-08-01T08:00:00Z',
          },
        ],
      }),
    })
  })

  await page.goto('/tuyendung/app/tin-tuyen-dung')

  await expect(page.getByRole('link', { name: 'Đăng tin', exact: true }).first()).toHaveAttribute(
    'href',
    '/tuyendung/app/tin-tuyen-dung/tao-moi',
  )
  const activeJob = page.getByTestId('job-list-item-jb_compact')
  await expect(activeJob.getByRole('link', { name: 'Kỹ sư Frontend React' })).toBeVisible()
  await expect(activeJob.getByText('Đang tuyển')).toBeVisible()
  await expect(activeJob.getByText('Tuyển đội ngũ sản phẩm')).toBeVisible()
  await expect(activeJob.getByRole('link', { name: '2 ứng viên' })).toBeVisible()
  await expect(activeJob.getByRole('link', { name: '1 hồ sơ chưa xem' }))
    .toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=jb_compact&scope=unread')
  await expect(activeJob.getByRole('link', { name: 'Mở hồ sơ Nguyễn Minh Anh' })).toBeVisible()
  await expect(page.getByTestId('job-list-item-jb_draft').getByRole('link', { name: 'Backend Engineer' })).toBeVisible()
  const statusTabs = page.getByRole('group', { name: 'Lọc theo trạng thái tin' })
  await expect(statusTabs.getByRole('button', { name: /Tất cả\s*2/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(statusTabs.getByRole('button', { name: /Ngừng tuyển\s*0/ })).toBeAttached()
  await expectNoHorizontalOverflow(page)

  const usesTableRows = await page.getByRole('button', { name: 'Lượt xem' }).isVisible()
  if (usesTableRows) {
    const rowHeight = await activeJob.evaluate((element) => element.getBoundingClientRect().height)
    expect(rowHeight).toBeLessThan(140)
  }

  await expect(activeJob.getByRole('link', { name: 'Chỉnh sửa tin' })).toBeVisible()
  await activeJob.getByRole('button', { name: 'Mở thao tác cho Kỹ sư Frontend React' }).click()
  await expect(page.getByRole('menuitem', { name: /Ngừng tuyển/ })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('searchbox', { name: 'Tìm tin tuyển dụng' }).fill('Frontend')
  await page.getByRole('searchbox', { name: 'Tìm tin tuyển dụng' }).press('Enter')
  await expect(page).toHaveURL(/q=Frontend/)
  await expect.poll(() => lastJobsQuery.get('q')).toBe('Frontend')

  await statusTabs.getByRole('button', { name: /Nháp/ }).click()
  await expect(page).toHaveURL(/status=draft/)
  await expect.poll(() => lastJobsQuery.get('status')).toBe('draft')
  await expect.poll(() => lastJobsQuery.get('q')).toBe('Frontend')
})

test('employer jobs: turning off AI opens the manual form directly', { tag: '@responsive' }, async ({ page }) => {
  const listPath = '/tuyendung/app/tin-tuyen-dung'
  const createPath = `${listPath}/tao-moi`
  let aiEnabled = true
  await mockPublicApi(page)
  await page.route('**/api/public/site/settings/', (route) => route.fulfill({
    json: { ai_job_generation_enabled: aiEnabled },
  }))
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('**/api/employer/me/', (route) => route.fulfill({
    json: { public_id: 'rec_verified', ...READY_EMPLOYER_READINESS, onboarding: { verification_completed: true } },
  }))
  await page.route(/\/api\/public\/(skills|jobs\/benefits|jobs\/languages)\/$/, (route) => route.fulfill({ json: [] }))
  await page.route('**/api/employer/campaigns/options/', (route) => route.fulfill({
    json: [{ public_id: 'camp_q3', name: 'Tuyển dụng Quý 3' }],
  }))

  const initialSettings = page.waitForResponse('**/api/public/site/settings/')
  await page.goto(listPath)
  const initialSettingsResponse = await initialSettings
  expect(await initialSettingsResponse.json()).toEqual({ ai_job_generation_enabled: true })
  aiEnabled = false

  await page.getByRole('main').getByRole('link', { name: 'Đăng tin', exact: true }).click()
  await expect(page).toHaveURL(createPath)
  await expect(page.getByLabel('Tiêu đề tin')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bạn muốn bắt đầu theo cách nào?' })).toHaveCount(0)
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page).toHaveURL(listPath)

  await page.goto(`${createPath}?mode=ai_brief&generation=old_generation&campaign=camp_q3`)
  await expect(page.getByLabel('Tiêu đề tin')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tạo tin tuyển dụng bằng AI' })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Chiến dịch tuyển dụng' })).toHaveValue('Tuyển dụng Quý 3')
  await expectNoHorizontalOverflow(page)
})

test('employer jobs: creation chooser leads to the complete manual five-section workflow', { tag: '@responsive' }, async ({ page }, testInfo) => {
  const hasDesktopPreview = testInfo.project.name === 'desktop-chromium'
  if (hasDesktopPreview) await page.setViewportSize({ width: 1728, height: 900 })
  let savedDraft = null
  let aiEnabled = true
  await mockPublicApi(page)
  await page.route('**/api/public/site/settings/', (route) => route.fulfill({ json: { ai_job_generation_enabled: aiEnabled } }))
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_verified',
        ...READY_EMPLOYER_READINESS,
        onboarding: {
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: true,
          candidate_dpa_submitted: true,
          dpa_accepted: true,
          verification_completed: true,
        },
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/public\/jobs\/categories\/.*/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        { id: 10, name: 'Công nghệ thông tin', parent: null, category_type: 'occupation_group' },
        { id: 18, name: 'IT - Phần mềm', parent: 10, category_type: 'domain' },
        { id: 19, name: 'Dữ liệu', parent: 10, category_type: 'domain' },
        { id: 12, name: 'Backend Engineer', parent: 18, category_type: 'specialization' },
      ]),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/options/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ public_id: 'camp_q3', name: 'Tuyển dụng Quý 3' }]) })
  })
  await page.route('http://localhost:8000/api/employer/jobs/posting-context/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        job_postable: true,
        publish_limit: 3,
        publish_remain: 3,
        responsibility_statement: {
          version: '2026-11',
          text: 'Tôi cam kết nội dung tin tuyển dụng là đúng sự thật và chịu trách nhiệm về tin đã đăng.',
        },
        lifecycle_policy: {
          mode: 'legacy',
          default_visibility_days: 30,
          max_visibility_days: 90,
          timezone: 'Asia/Ho_Chi_Minh',
        },
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/\?as=draft$/, async (route) => {
    savedDraft = route.request().postDataJSON()
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'job_draft', status: 'draft', ...savedDraft }),
    })
  })
  await page.route('http://localhost:8000/api/employer/jobs/job_draft/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'job_draft', status: 'draft', ...savedDraft }),
    })
  })
  await page.route('http://localhost:8000/api/public/jobs/benefits/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 1, name: 'Bảo hiểm' }]) })
  })
  await page.route('http://localhost:8000/api/public/jobs/languages/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 2, name: 'Tiếng Anh' }]) })
  })
  await page.route('http://localhost:8000/api/public/skills/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 3, name: 'React' }]) })
  })
  await page.route(/http:\/\/localhost:8000\/api\/public\/locations\/.*/, async (route) => {
    const level = new URL(route.request().url()).searchParams.get('level')
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(level === 'ward'
        ? [{ id: 2, name: 'Phường Hải Châu', level: 'ward', parent: 1 }, { id: 3, name: 'Phường Hòa Cường', level: 'ward', parent: 1 }]
        : [{ id: 1, name: 'Đà Nẵng', level: 'province' }]),
    })
  })

  const initialCatalogResponses = Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/public/jobs/categories/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/employer/campaigns/options/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/employer/jobs/posting-context/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/public/jobs/benefits/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/public/jobs/languages/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/public/skills/' && response.status() === 200),
    page.waitForResponse((response) => new URL(response.url()).pathname === '/api/public/locations/' && response.status() === 200),
  ])

  await page.goto('/tuyendung/app/tin-tuyen-dung/tao-moi?campaign=camp_q3')
  await expect(page.getByRole('heading', { name: 'Bạn muốn bắt đầu theo cách nào?' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Nhờ AI soạn tin/ })).toBeChecked()
  await expect(page.getByRole('radio', { name: /Chuẩn hóa JD có sẵn/ })).toBeVisible()
  await expect(page).toHaveURL(/campaign=camp_q3/)
  await expectNoHorizontalOverflow(page)
  await page.getByText('Nhập thủ công', { exact: true }).click()
  await page.getByRole('button', { name: /Mở form/ }).click()
  await initialCatalogResponses

  await expect(page).toHaveURL(/campaign=camp_q3/)
  await expect(page).toHaveURL(/mode=manual/)
  await expect(page.getByLabel('Tiêu đề tin')).toBeVisible()
  await expect(page.getByLabel('Tiêu đề tin')).toHaveAttribute('maxlength', '255')
  if (page.viewportSize().width < 1280) {
    await expect(page.getByRole('button', { name: /^Thông tin chung \d+\/\d+$/ })).toBeVisible()
  }
  if (hasDesktopPreview) {
    const preview = page.getByRole('region', { name: 'Xem trước tin tuyển dụng' })
    await expect(preview.getByRole('button', { name: 'Mở bản xem trước đầy đủ' })).toBeVisible()
    await expect(preview.getByRole('button', { name: 'Danh sách việc làm' })).toHaveAttribute('aria-pressed', 'true')
    await preview.getByRole('button', { name: 'Chi tiết tin tuyển dụng' }).click()
    await expect(preview.getByRole('button', { name: 'Chi tiết tin tuyển dụng' })).toHaveAttribute('aria-pressed', 'true')
    await preview.getByRole('button', { name: 'Danh sách việc làm' }).click()
  } else {
    await expect(page.getByRole('button', { name: 'Xem trước' })).toBeVisible()
  }
  await page.getByLabel('Vị trí chuyên môn').click()
  const categoryDialog = page.getByRole('dialog', { name: 'Chọn vị trí chuyên môn' })
  await categoryDialog.getByRole('button', { name: 'Mở danh mục nghề Công nghệ thông tin' }).click()
  await categoryDialog.getByRole('button', { name: 'Chọn vị trí chuyên môn Backend Engineer' }).click()
  await expect(categoryDialog).toHaveCount(0)
  await expect(page.getByText('Cách ứng viên tìm thấy tin tuyển dụng của bạn')).toBeVisible()
  await page.getByLabel('Kiến thức chuyên ngành').click()
  await page.getByRole('option', { name: 'IT - Phần mềm', exact: true }).click()
  await page.getByRole('option', { name: 'Dữ liệu', exact: true }).click()
  await page.keyboard.press('Escape')

  await page.getByLabel('Loại công việc').click()
  for (const label of ['Toàn thời gian', 'Bán thời gian', 'Thời vụ', 'Làm tại nhà (việc làm phổ thông)', 'Thực tập', 'Khác']) {
    await expect(page.getByRole('option', { name: label, exact: true })).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await page.getByLabel('Hình thức làm việc').click()
  for (const label of ['Làm việc tại văn phòng / Onsite', 'Làm việc từ xa / Remote', 'Làm việc linh hoạt / Hybrid']) {
    await expect(page.getByRole('option', { name: label, exact: true })).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: /Thông tin chung/ })).toBeVisible()
  await pickOption(page, page.getByRole('combobox', { name: 'Cách hiển thị thu nhập' }), /^Thu nhập khi đạt 100% KPI$/)
  await page.getByLabel('Đến mức').fill('7000000')
  await page.getByLabel('Đến mức').blur()
  await expect(page.locator('#description').getByRole('heading', { name: /Mô tả công việc/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Kỳ vọng về ứng viên/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Thông tin nhận hồ sơ/ })).toBeVisible()
  await expect(page.getByText('Thời gian hiển thị tin', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Số ngày hiển thị')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Tự động cập nhật trạng thái hồ sơ/ })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Bật tự động cập nhật trạng thái hồ sơ' })).toBeChecked()
  const autoStatusToggle = page.getByRole('button', { name: /Tự động cập nhật trạng thái hồ sơ/ })
  await expect(autoStatusToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(autoStatusToggle).toContainText('3 tuần')
  await autoStatusToggle.click()
  await expect(page.getByRole('combobox', { name: 'Thời hạn tự động chuyển hồ sơ' })).toContainText('3 tuần')
  await expect(page.getByRole('heading', { name: 'Dịch vụ và gia tăng hiệu quả' })).toHaveCount(0)
  await expect(page.getByText('3 lý do nên ứng tuyển', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thêm lý do (0/3)' })).toBeVisible()
  await expect(page.locator('.company-rich-editor__content')).toHaveCount(3)
  await expect(page.locator('.company-rich-editor__content').first()).toHaveCSS('min-height', '230px')
  await pickOption(page, page.getByRole('combobox', { name: /Khu vực 1 - Tỉnh\/thành phố/ }), /^Đà Nẵng$/)
  await pickOption(page, page.getByRole('combobox', { name: /Phường\/xã 1/ }), /^Phường Hải Châu$/)
  await page.getByLabel(/Địa điểm chi tiết 1/).fill('123 đường Nguyễn Huệ')
  await page.getByRole('button', { name: 'Thêm phường/xã' }).click()
  const wardPicker = page.getByRole('dialog', { name: 'Chọn phường/xã' })
  await wardPicker.getByRole('checkbox', { name: 'Phường Hòa Cường' }).click()
  await wardPicker.getByRole('button', { name: 'Áp dụng (1)' }).click()
  await expect(page.getByRole('combobox', { name: /Phường\/xã 2/ })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm khu vực làm việc' }).click()
  await expect(page.getByRole('combobox', { name: /Khu vực 2 - Tỉnh\/thành phố/ })).toBeVisible()
  await expect(page.getByText(/^Thời gian làm việc/)).toBeVisible()
  await expect(page.getByLabel('Từ thứ')).toBeVisible()
  await expect(page.getByLabel('Đến thứ')).toBeVisible()
  await expect(page.getByLabel('Mô tả thời gian làm việc')).toBeVisible()
  await page.getByLabel('Mô tả thời gian làm việc').fill('Làm việc linh hoạt theo lịch của đội ngũ.')
  await page.getByRole('button', { name: 'Thêm thời gian' }).click()
  await expect(page.getByLabel('Từ thứ')).toHaveCount(2)
  await page.getByRole('button', { name: /Xóa khung giờ/ }).first().click()
  await page.getByRole('button', { name: /Xóa khung giờ/ }).first().click()
  await expect(page.getByLabel('Từ thứ')).toHaveCount(0)
  await expect(page.getByText('Kỹ năng cần có', { exact: true })).toBeVisible()
  await expect(page.locator('#expectations').getByText('Ngoại ngữ', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Họ và tên người nhận')).toHaveValue('Nguyễn An')
  await expect(page.locator('#application').getByText('hr@example.com', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lưu nháp' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Đăng tin$/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /chịu trách nhiệm về tin đã đăng/ })).toBeVisible()
  await page.getByText(/chịu trách nhiệm về tin đã đăng/).click()
  await expect(page.getByRole('checkbox', { name: /chịu trách nhiệm về tin đã đăng/ })).toBeChecked()
  expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight - window.innerHeight])).toEqual([0, 0])
  await page.getByText(/chịu trách nhiệm về tin đã đăng/).click()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Lưu nháp' }).click()
  await expect.poll(() => savedDraft).not.toHaveProperty('requested_visibility_days')
  await expect.poll(() => savedDraft).toMatchObject({
    salary_type: 'up_to',
    salary_min: null,
    salary_max: 7000000,
    income_display_type: 'income_at_kpi',
    category_assignments: [
      { category: 12, role: 'primary_specialization', sort_order: 0 },
      { category: 18, role: 'domain_knowledge', sort_order: 1 },
      { category: 19, role: 'domain_knowledge', sort_order: 2 },
    ],
    job_locations: [
      { location: 2, address_detail: '123 đường Nguyễn Huệ', sort_order: 0 },
      { location: 3, address_detail: '', sort_order: 1 },
    ],
  })
  await expect(page).toHaveURL(/\/tuyendung\/app\/tin-tuyen-dung\/job_draft\/chinh-sua$/)
  await expect(page.getByLabel('Từ mức thu nhập')).toHaveValue('')
  await expect(page.getByLabel('Đến mức')).toHaveValue('7.000.000')
  await expect(page.getByLabel('Từ thứ')).toHaveCount(0)
  await expect(page.getByLabel('Mô tả thời gian làm việc')).toHaveValue('Làm việc linh hoạt theo lịch của đội ngũ.')

  if (hasDesktopPreview) {
    aiEnabled = false
    await page.getByTestId('workspace-topbar').getByRole('link', { name: 'Đăng tin', exact: true }).click()
    await expect(page).toHaveURL('/tuyendung/app/tin-tuyen-dung/tao-moi')
    await expect(page.getByLabel('Tiêu đề tin')).toHaveValue('')
    await expect(page.getByRole('heading', { name: 'Bạn muốn bắt đầu theo cách nào?' })).toHaveCount(0)
  }
})

test('employer jobs: direct AI modes preserve campaign, resume generation and attribute the saved draft', { tag: '@responsive' }, async ({ page }) => {
  let createdGenerationPayload = null
  let savedAiDraft = null
  await mockPublicApi(page)
  await page.route('**/api/public/site/settings/', (route) => route.fulfill({ json: { ai_job_generation_enabled: true } }))
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_verified',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/public\/jobs\/categories\/.*/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        { id: 10, name: 'Công nghệ thông tin', parent: null, category_type: 'occupation_group' },
        { id: 18, name: 'IT - Phần mềm', parent: 10, category_type: 'domain' },
        { id: 12, name: 'Backend Engineer', parent: 18, category_type: 'specialization' },
      ]),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/options/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ public_id: 'camp_ai', name: 'Chiến dịch AI' }]) })
  })
  await page.route('http://localhost:8000/api/employer/jobs/posting-context/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        job_postable: true,
        publish_limit: 3,
        publish_remain: 3,
        responsibility_statement: {
          version: '2026-11',
          text: 'Tôi cam kết nội dung tin tuyển dụng là đúng sự thật và chịu trách nhiệm về tin đã đăng.',
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/public/jobs/benefits/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 1, name: 'Bảo hiểm' }]) })
  })
  await page.route('http://localhost:8000/api/public/jobs/languages/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 2, name: 'Tiếng Anh' }]) })
  })
  await page.route('http://localhost:8000/api/public/skills/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 3, name: 'Python' }]) })
  })
  await page.route(/http:\/\/localhost:8000\/api\/public\/locations\/.*/, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 1, name: 'Đà Nẵng', level: 'province' }]) })
  })
  await page.route('http://localhost:8000/api/employer/jobs/ai-generations/', async (route) => {
    createdGenerationPayload = route.request().postDataJSON()
    await route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'generation_e2e',
        status: 'queued',
        phase: 'queued',
        quota_remaining: 9,
      }),
    })
  })
  let pollCount = 0
  await page.route('http://localhost:8000/api/employer/jobs/ai-generations/generation_e2e/', async (route) => {
    pollCount += 1
    if (pollCount === 1) {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          public_id: 'generation_e2e',
          mode: 'ai_brief',
          status: 'processing',
          phase: 'generating',
          quota_remaining: 9,
        }),
      })
      return
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'generation_e2e',
        mode: 'ai_brief',
        status: 'completed',
        phase: 'completed',
        suggestion: {
          title: 'Kỹ sư Backend AI',
          description: '<ul><li>Xây dựng API tuyển dụng.</li></ul>',
          requirements: '<ul><li>Thành thạo Python.</li></ul>',
          benefits: '',
          work_types: ['hybrid'],
          employment_type: 'full_time',
          experience_years: '2',
          position_level: 'employee',
          education_level: 'university',
          category_assignments: [{ category: 12, category_name: 'Backend Engineer', role: 'primary_specialization', sort_order: 0 }],
          job_skills: [{ skill: 3, skill_name: 'Python', importance: 'required', min_level: '' }],
          job_benefits: [],
        },
        warnings: ['benefits_without_source_removed'],
        unresolved_suggestions: { categories: [], skills: [], benefits: [] },
        manual_fields: ['salary_type', 'salary_min', 'salary_max', 'job_locations', 'deadline', 'campaign', 'application_contact'],
        quota_remaining: 9,
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/\?as=draft$/, async (route) => {
    savedAiDraft = route.request().postDataJSON()
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'job_ai_draft', status: 'draft', ...savedAiDraft }),
    })
  })
  await page.route('http://localhost:8000/api/employer/jobs/job_ai_draft/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'job_ai_draft', status: 'draft', ...savedAiDraft }),
    })
  })

  await page.goto('/tuyendung/app/tin-tuyen-dung/tao-moi?mode=manual&campaign=camp_ai')
  await expect(page.getByLabel('Tiêu đề tin')).toBeVisible()
  await expect(page).toHaveURL(/mode=manual/)
  await expect(page).toHaveURL(/campaign=camp_ai/)
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/tin-tuyen-dung/tao-moi?mode=jd_text&campaign=camp_ai')
  await expect(page.getByLabel('Nội dung JD hiện có')).toBeVisible()
  await expect(page).toHaveURL(/mode=jd_text/)
  await expect(page).toHaveURL(/campaign=camp_ai/)
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/tin-tuyen-dung/tao-moi?mode=ai_brief&campaign=camp_ai')
  await expectNoHorizontalOverflow(page)
  await page.getByLabel('Vị trí cần tuyển').fill('Kỹ sư Backend')
  await page.getByRole('button', { name: 'Tạo bản nháp bằng AI' }).click()
  await expect(page.getByRole('status')).toContainText('Đang viết nội dung tuyển dụng')
  await expectNoHorizontalOverflow(page)
  await expect.poll(() => createdGenerationPayload).toMatchObject({
    mode: 'ai_brief',
    locale: 'vi-VN',
    brief: { position: 'Kỹ sư Backend' },
  })
  await expect(page).toHaveURL(/mode=ai_brief/)
  await expect(page).toHaveURL(/campaign=camp_ai/)
  await expect(page).toHaveURL(/generation=generation_e2e/)
  await expect(page.getByLabel('Tiêu đề tin')).toHaveValue('Kỹ sư Backend AI')
  await expect(page.getByRole('region', { name: 'Tạo tin tuyển dụng bằng AI' })).toHaveCount(0)
  await expect(page.getByText('Bản nháp AI đã được điền vào form')).toHaveCount(0)
  await expectNoHorizontalOverflow(page)

  await page.reload()
  await expect(page.getByLabel('Tiêu đề tin')).toHaveValue('Kỹ sư Backend AI')
  await expect(page.getByRole('region', { name: 'Tạo tin tuyển dụng bằng AI' })).toHaveCount(0)
  await expect(page).toHaveURL(/generation=generation_e2e/)
  await page.getByRole('button', { name: 'Lưu nháp' }).click()
  await expect.poll(() => savedAiDraft).toMatchObject({
    title: 'Kỹ sư Backend AI',
    campaign: 'camp_ai',
    ai_generation_public_id: 'generation_e2e',
  })
})

test('employer jobs: detail workspace is compact, actionable and responsive', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_verified',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/jobs/jb_workspace/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'jb_workspace', slug: 'ky-su-frontend-react', title: 'Kỹ sư Frontend React', status: 'active', effective_state: 'expired',
        campaign: 'camp_product', campaign_name: 'Tuyển đội ngũ sản phẩm',
        deadline: '2026-08-01', is_expired: true, view_count: 36, impression_count: 240,
        application_summary: {
          total: 2,
          unviewed: 1,
          unanswered: 2,
          by_status: { submitted: 1, viewed: 0, shortlisted: 0, interviewed: 1, accepted: 0, rejected: 0 },
        },
        requested_visibility_days: 30,
        first_approved_at: '2026-08-01T02:00:00Z',
        visibility_starts_at: '2026-08-01T02:00:00Z',
        visibility_ends_at: '2099-08-31T02:00:00Z',
        application_count: 2, number_of_vacancies: 2, salary_type: 'range',
        salary_min: 18000000, salary_max: 30000000, employment_type: 'full_time',
        work_type: 'hybrid', work_types: ['hybrid', 'onsite'], experience_years: '2',
        education_level: 'university', position_level: 'employee', gender_requirement: 'any',
        age_min: 22, age_max: 35,
        description: '<p>Xây dựng giao diện sản phẩm tuyển dụng.</p>',
        requirements: '<p>Thành thạo React và JavaScript.</p>',
        benefits: '<p>Lương tháng 13 và bảo hiểm sức khỏe.</p>',
        category_assignments: [{ id: 1, category_name: 'Frontend Developer', role: 'primary_specialization' }],
        job_locations: [{ id: 1, location: 11, province_name: 'Đà Nẵng', location_name: 'Phường Hải Châu', address_detail: '123 Nguyễn Văn Linh' }],
        work_schedules: [{ id: 1, weekday_from: 1, weekday_to: 5, start_time: '08:30:00', end_time: '17:30:00' }],
        job_skills: [{ id: 1, skill: 3, skill_name: 'React', importance: 'required' }],
        job_benefits: [{ id: 1, benefit: 4, benefit_name: 'Bảo hiểm sức khỏe' }],
        language_requirements: [{ id: 1, language: 2, language_name: 'Tiếng Anh', proficiency_label: 'Sử dụng trong công việc' }],
        application_contact: { recipient_name: 'Nguyễn An', phone: '0912345678', emails: [{ id: 1, email: 'hr@example.com' }] },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/jobs/posting-context/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        default_deadline_days: 30,
        max_deadline_days: 90,
        max_public_lifetime_days: 90,
      }),
    })
  })
  const applicationQueries = []
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/.*/, async (route) => {
    const params = new URL(route.request().url()).searchParams
    applicationQueries.push(params)
    const applications = [
      {
        public_id: 'app_applied', candidate_name: 'Trần Minh', candidate_email: 'minh@example.com',
        submitted_cv_title: 'Frontend CV', source: 'applied', status: 'submitted', applied_at: '2026-07-20T08:00:00Z',
      },
      {
        public_id: 'app_interviewed', candidate_name: 'Lê Hoa', candidate_email: 'hoa@example.com',
        submitted_cv_title: 'Product CV', source: 'applied', status: 'interviewed', applied_at: '2026-07-19T08:00:00Z',
      },
    ].filter((item) => !params.get('status') || item.status === params.get('status'))
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ count: applications.length, next: null, previous: null, results: applications }),
    })
  })

  await page.goto('/tuyendung/app/tin-tuyen-dung/jb_workspace')

  await expect(page).toHaveTitle('Chi tiết tin tuyển dụng | ProCV cho Nhà tuyển dụng')
  await expect(page.getByRole('heading', { name: 'Kỹ sư Frontend React' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mở chiến dịch Tuyển đội ngũ sản phẩm' }))
    .toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_product?active_tab=job')
  await expect(page.getByRole('link', { name: /Chỉnh sửa/ })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/jb_workspace/chinh-sua')
  await page.getByRole('button', { name: 'Gia hạn' }).click()
  const extensionDialog = page.getByRole('dialog', { name: 'Gia hạn tin tuyển dụng' })
  await expect(extensionDialog.getByLabel('Hạn nhận hồ sơ')).toBeVisible()
  await expect(extensionDialog.getByLabel('Tổng thời gian hiển thị từ lần duyệt đầu')).toHaveCount(0)
  await expectNoHorizontalOverflow(page)
  await extensionDialog.getByRole('button', { name: 'Hủy' }).click()
  const metrics = page.getByRole('group', { name: 'Số liệu của tin' })
  await expect(metrics.getByRole('button', { name: /Lượt xem tin\s*36/ })).toContainText('240 hiển thị')
  await expect(metrics.getByRole('button', { name: /Ứng viên\s*2/ })).toBeVisible()
  await expect(metrics.getByRole('button', { name: /CV chưa xem\s*1/ })).toBeVisible()
  await expect(metrics.getByRole('button', { name: /Chưa phản hồi\s*2/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Xem tin đăng/ })).toHaveCount(0)
  const jobTabs = page.getByRole('tablist', { name: 'Chọn nội dung quản lý tin' })
  await expect(jobTabs).toBeVisible()
  await expect(jobTabs.getByRole('tab')).toHaveCount(3)
  await expect(jobTabs.getByRole('tab', { selected: true })).toContainText('CV ứng tuyển')
  await expect(page.getByText('Trần Minh').filter({ visible: true })).toBeVisible()
  await expect.poll(() => applicationQueries.at(-1)?.get('latest')).toBe('1')
  await expectNoHorizontalOverflow(page)

  const chips = page.getByRole('group', { name: 'Lọc hồ sơ theo trạng thái' })
  await chips.getByRole('button', { name: /Phỏng vấn\s*1/ }).click()
  await expect.poll(() => applicationQueries.at(-1)?.get('status')).toBe('interviewed')
  await expect(page.getByText('Trần Minh').filter({ visible: true })).toHaveCount(0)
  await expect(page.getByText('Lê Hoa').filter({ visible: true })).toBeVisible()
  await expect(page).toHaveURL(/cv_filter=interviewed/)
  await expectNoHorizontalOverflow(page)

  await jobTabs.getByRole('tab', { name: 'Thông tin tuyển dụng' }).click()
  await expect(page).toHaveURL(/active_tab=job/)
  await expect(page.getByText('18 - 30 triệu')).toBeVisible()
  await expect(page.getByText('Phường Hải Châu')).toBeVisible()
  await expect(page.getByText('React', { exact: true })).toBeVisible()
  await expect(page.getByText('Bảo hiểm sức khỏe', { exact: true })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/app/tin-tuyen-dung/jb_workspace?active_tab=viewed_job')
  await expect(page.getByTestId('job-funnel-impressions')).toContainText('240')
  await expect(page.getByTestId('job-funnel-views')).toContainText('Chuyển đổi 15%')
  await expectNoHorizontalOverflow(page)
})

test('employer applications: grouped CV workspace is clear across responsive layouts', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await page.addInitScript(() => window.localStorage.setItem('procv_employer_applications_view', 'list'))
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_applications',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  const applications = [
    {
      public_id: 'app_befb3400ade3', candidate_name: 'Lê Văn Hậu',
      candidate_email: 'levanhaum@gmail.com', job: 'jb_987ecf21d547',
      job_title: 'Senior Frontend Developer', submitted_cv_title: 'CV Frontend 2026',
      submitted_cv_version: 'cvv_frontend_2', submitted_cv_source: 'builder',
      source: 'applied', status: 'viewed', employer_note: 'React tốt', employer_rating: 4,
      available_decisions: ['shortlisted', 'interviewed', 'accepted', 'rejected'],
      cover_letter: 'Tôi mong muốn đồng hành cùng đội ngũ sản phẩm.',
      applied_at: '2026-08-02T09:20:00+07:00',
      ai_match_score: 72, ai_match_level: 'high', ai_match_status: 'ready',
    },
    {
      public_id: 'app_previous', candidate_name: 'Lê Văn Hậu',
      candidate_email: 'LEVANHAUM@gmail.com', job: 'jb_987ecf21d547',
      job_title: 'Senior Frontend Developer', submitted_cv_title: 'CV Frontend bản đầu',
      submitted_cv_version: 'cvv_frontend_1', submitted_cv_source: 'upload',
      source: 'applied', status: 'submitted', employer_note: '', employer_rating: null,
      available_decisions: ['shortlisted', 'interviewed', 'accepted', 'rejected'],
      applied_at: '2026-07-28T08:00:00+07:00',
      ai_match_score: null, ai_match_level: null, ai_match_status: 'not_consented',
    },
  ]
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ count: 2, next: null, previous: null, results: applications }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ count: 1, next: null, previous: null, results: [{ public_id: 'jb_987ecf21d547', title: 'Senior Frontend Developer' }] }),
    })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/ai-match/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ready', analysed_at: '2026-08-02T09:21:00+07:00', error_code: '',
        result: {
          schema_version: 2,
          overall: { score: 72, level: 'high', label: 'Phù hợp', confidence: 'high', relevance: 81 },
          components: [
            { key: 'skills', score: 67, weight: 0.4, status: 'ok', detail: { matched: [{}, {}], missing: [{}] } },
            { key: 'experience', score: 78, weight: 0.3, status: 'ok', detail: { cv_months: 72, required_band: '3', relevance_score: 81 } },
            { key: 'education', score: 100, weight: 0.1, status: 'ok', detail: { required: 'university', cv: 'university' } },
            { key: 'position_level', score: 70, weight: 0.1, status: 'ok', detail: { required: 'team_lead', cv: 'employee' } },
            { key: 'languages', score: null, weight: 0.1, status: 'not_required', detail: {} },
          ],
          skills: {
            matched: [
              { name: 'ReactJS', importance: 'required', match_type: 'exact', evidence: 'Xây dựng design system bằng React cho 4 sản phẩm.' },
              { name: 'TypeScript', importance: 'preferred', match_type: 'exact', evidence: '' },
            ],
            missing: [{ name: 'GraphQL', importance: 'required' }],
            extra: ['Figma'],
          },
          requirements: [],
          flags: { relevance_discount_applied: false, language_cap_applied: false, experience_estimated: false },
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/extracted-profile/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ready', error_code: '',
        profile: {
          source: 'builder', language: 'vi', title: 'Senior Frontend Developer',
          skill_groups: [{ group: 'Frontend', skills: ['ReactJS', 'TypeScript'] }, { group: '', skills: ['Figma'] }],
          experience: { months: 72, band: 'over_5', estimated: false, item_count: 2 },
          education_level: 'university', position_level: 'employee',
          languages: [{ code: 'en', level: 'working' }],
          sections: [
            { key: 'summary', items: [{ title: '', subtitle: '', start: null, end: null, lines: ['6 năm xây dựng sản phẩm React cho thương mại điện tử.'] }] },
            {
              key: 'experience',
              items: [
                { title: 'Senior Frontend Developer', subtitle: 'Công ty Sao Mai', start: '2022-03', end: null, lines: ['Xây dựng design system bằng React cho 4 sản phẩm.', 'Giảm 35% thời gian tải trang thanh toán.'] },
                { title: 'Frontend Developer', subtitle: 'Công ty Biển Xanh', start: '2019-06', end: '2022-02', lines: ['Phát triển trang quản trị đơn hàng.'] },
              ],
            },
            { key: 'education', items: [{ title: 'Kỹ sư Công nghệ thông tin', subtitle: 'Đại học Đà Nẵng', start: '2015-09', end: '2019-06', lines: [] }] },
          ],
          missing: [],
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/cv/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        application_public_id: 'app_befb3400ade3', job_public_id: 'jb_987ecf21d547',
        status: 'viewed', submitted_at: '2026-08-02T09:20:00+07:00',
        submitted_cv_title: 'CV Frontend 2026', submitted_cv_source: 'builder',
        preferred_location_names: ['Đà Nẵng', 'Làm việc từ xa'], allow_ai_analysis: true,
        contact_name: 'Lê Văn Hậu', contact_email: 'levanhaum@gmail.com', contact_phone: '0905123456',
        cv: {
          public_id: 'cvv_frontend_2', version_number: 2, schema_version: 1,
          template_renderer_key: 'single_column_v1', template_renderer_version: '1',
          content_json: {
            personal_info: {
              full_name: 'Lê Văn Hậu', headline: 'Senior Frontend Developer',
              email: 'levanhaum@gmail.com', phone: '0905123456', address: 'Đà Nẵng',
            },
            sections: [{
              instance_id: 'summary_1', section_key: 'summary', title: 'Tóm tắt chuyên môn',
              enabled: true, items: [{ item_id: 'summary_item_1', value: '6 năm xây dựng sản phẩm React.' }],
            }],
          },
          layout_json: { regions: [{ id: 'main', width_percent: 100, section_instance_ids: ['summary_1'] }] },
          style_json: { theme_color: '#059669', font_family: 'Roboto', font_scale: 1, line_height: 1.4 },
          assets: [],
        },
      }),
    })
  })
  const history = [
    { from_status: '', to_status: 'submitted', note: '', changed_by_name: '', created_at: '2026-08-02T09:20:00+07:00', reverted_at: null, can_undo: false, candidate_notice: null },
    {
      from_status: 'submitted', to_status: 'viewed', note: '', changed_by_name: 'HR Team', created_at: '2026-08-02T09:30:00+07:00', reverted_at: null, can_undo: false,
      candidate_notice: { state: 'delivered', deliver_at: '2026-08-02T09:30:00+07:00', delivered_at: '2026-08-02T09:31:00+07:00', email_sent_at: '2026-08-02T09:31:05+07:00' },
    },
  ]
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/history/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(history) })
  })
  const decisions = []
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/status/', async (route) => {
    const { status } = route.request().postDataJSON()
    decisions.push(status)
    applications[0] = { ...applications[0], status, available_decisions: ['interviewed', 'accepted', 'rejected'] }
    const noticeAt = new Date(Date.now() + 15_000).toISOString()
    history.push({
      from_status: 'viewed', to_status: status, note: '', changed_by_name: 'HR Team', created_at: '2026-08-02T10:00:00+07:00', reverted_at: null, can_undo: true,
      candidate_notice: { state: 'scheduled', deliver_at: noticeAt, delivered_at: null, email_sent_at: null },
    })
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ application: applications[0], candidate_notice_at: noticeAt }),
    })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/status/undo/', async (route) => {
    decisions.push('undo')
    applications[0] = { ...applications[0], status: 'viewed', available_decisions: ['shortlisted', 'interviewed', 'accepted', 'rejected'] }
    history[history.length - 1] = { ...history.at(-1), reverted_at: '2026-08-02T10:01:00+07:00', can_undo: false, candidate_notice: { ...history.at(-1).candidate_notice, state: 'undone' } }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(applications[0]) })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/cv/exports/', async (route) => {
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'cve_1', status: 'completed', download_url: 'http://localhost:8000/api/employer/applications/app_befb3400ade3/cv/exports/cve_1/download/' }),
    })
  })
  await page.route('http://localhost:8000/api/employer/applications/app_befb3400ade3/cv/exports/cve_1/download/', async (route) => {
    await route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4 snapshot' })
  })

  await page.goto('/tuyendung/app/ho-so-ung-tuyen?job=jb_987ecf21d547&q=levanhaum%40gmail.com&application=app_befb3400ade3')

  const sheet = page.getByRole('dialog', { name: 'Lê Văn Hậu' })
  const inspector = page.getByTestId('application-inspector')
  const cvPreview = sheet.getByTestId('application-cv-preview')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText('Senior Frontend Developer').first()).toBeVisible()
  await expect(cvPreview.getByLabel('Xem trước CV single_column_v1 trang 1')).toBeVisible()
  await expect(cvPreview.getByRole('button', { name: /Nhắn tin/ })).toHaveCount(0)
  const zoom = cvPreview.getByRole('group', { name: 'Thu phóng CV' })
  await zoom.getByRole('button', { name: 'Phóng to' }).click()
  await zoom.getByRole('button', { name: 'Vừa khung' }).click()
  await expect(zoom.getByRole('button', { name: 'Vừa khung' })).toBeDisabled()
  const download = page.waitForEvent('download')
  await cvPreview.getByRole('button', { name: /Tải PDF/ }).click()
  expect((await download).suggestedFilename()).toBe('CV - Lê Văn Hậu.pdf')

  await cvPreview.getByText('Hồ sơ trích xuất', { exact: true }).click()
  await expect(cvPreview.getByText('Công ty Sao Mai')).toBeVisible()
  await expect(cvPreview.getByText(/03\/2022 –\s*Hiện tại/)).toBeVisible()
  await cvPreview.getByText('CV gốc', { exact: true }).click()
  await expect(cvPreview.getByLabel('Xem trước CV single_column_v1 trang 1')).toBeVisible()

  await expect(sheet.getByText('levanhaum@gmail.com', { exact: true }).first()).toBeVisible()
  await expect(inspector.getByText('Đà Nẵng, Làm việc từ xa')).toBeVisible()
  await expect(inspector.getByText(/Đã báo ứng viên/)).toBeVisible()

  await sheet.getByRole('tab', { name: 'Đánh giá AI' }).click()
  await expect(inspector).toContainText('Điểm được tính thế nào')
  await expect(inspector).toContainText('Xây dựng design system bằng React cho 4 sản phẩm.')
  await expect(inspector).toContainText('GraphQL')
  await sheet.getByRole('tab', { name: 'Thông tin ứng tuyển' }).click()

  const decisionBar = inspector.getByRole('group', { name: 'Quyết định cho hồ sơ' })
  await decisionBar.getByRole('button', { name: 'Phù hợp', exact: true }).click()
  await expect(inspector.getByRole('status').filter({ hasText: 'Ứng viên sẽ được báo sau' })).toBeVisible()
  await inspector.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(inspector.getByText('Không gửi: đã hoàn tác')).toBeVisible()
  expect(decisions).toEqual(['shortlisted', 'undo'])

  await decisionBar.getByRole('button', { name: 'Không phù hợp' }).click()
  const confirm = page.getByRole('dialog', { name: 'Xác nhận không phù hợp' })
  await expect(confirm).toContainText('không thể đổi tiếp')
  await confirm.getByRole('button', { name: 'Đóng', exact: true }).click()
  expect(decisions).toEqual(['shortlisted', 'undo'])
  await expectNoHorizontalOverflow(page)
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/sheet-${page.viewportSize().width}.png` })

  await sheet.getByRole('button', { name: 'Đóng hộp thoại' }).click()
  await expect(sheet).toBeHidden()
  const candidateList = page.getByTestId('application-candidate-list')
  if (page.viewportSize().width < 640) {
    await expect(page.getByRole('group', { name: 'Lọc trạng thái hồ sơ' })).toHaveCount(0)
    await candidateList.getByRole('button', { name: 'Bộ lọc (1)' }).click()
    const filterSheet = page.getByRole('dialog', { name: 'Bộ lọc' })
    await expect(filterSheet.getByRole('group', { name: 'Lọc trạng thái hồ sơ' })).toBeVisible()
    await expect(filterSheet.getByRole('combobox', { name: 'Tin tuyển dụng' })).toBeVisible()
    await expect(filterSheet.getByRole('combobox', { name: 'Chiến dịch' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/filters-${page.viewportSize().width}.png` })
    await filterSheet.getByRole('button', { name: 'Xem kết quả' }).click()
    await expect(filterSheet).toBeHidden()
  } else {
    await expect(candidateList.getByRole('combobox', { name: 'Lọc theo tin tuyển dụng' })).toBeVisible()
  }
  await expect(candidateList.getByRole('button', { name: 'Xem CV Frontend 2026 của Lê Văn Hậu' })).toBeVisible()
  await expect(candidateList.getByRole('button', { name: 'Xem CV Frontend bản đầu của Lê Văn Hậu' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Quay lại chi tiết tin tuyển dụng' }).click()
  await expect(page).toHaveURL('/tuyendung/app/tin-tuyen-dung/jb_987ecf21d547')

  applications[1] = { ...applications[1], status: 'rejected', available_decisions: [] }
  const deletions = []
  await page.route('http://localhost:8000/api/employer/applications/delete/', async (route) => {
    deletions.push(route.request().postDataJSON())
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ deleted: 1, skipped: 0 }) })
  })
  await page.goto('/tuyendung/app/ho-so-ung-tuyen')
  await expect(page.getByRole('button', { name: /Quay lại/ })).toHaveCount(0)
  await candidateList.locator('tr').filter({ has: page.getByRole('button', { name: 'Xem CV Frontend bản đầu của Lê Văn Hậu' }) }).getByRole('checkbox', { name: 'Chọn dòng' }).click()
  const bulk = candidateList.getByRole('region', { name: 'Đã chọn 1' })
  await bulk.getByRole('button', { name: /Xóa \(1\)/ }).click()
  const deleteDialog = page.getByRole('dialog')
  await expect(deleteDialog).toContainText('không khôi phục được')
  expect(deletions).toEqual([])
  await deleteDialog.getByRole('button', { name: 'Xóa vĩnh viễn' }).click()
  await expect(page.getByText('Đã xóa 1 hồ sơ.')).toBeVisible()
  expect(deletions).toEqual([{ public_ids: ['app_previous'] }])
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/list-${page.viewportSize().width}.png` })
})

test('employer campaigns: status tabs and one next action per row', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_campaign',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  const listRequests = []
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/(?:\?.*)?$/, async (route) => {
    listRequests.push(new URL(route.request().url()).searchParams)
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        count: 1,
        next: null,
        previous: null,
        status_counts: { all: 1, active: 1, paused: 0, scheduled: 0, draft: 0, ended: 0 },
        attention_counts: { needs_review: 1, expired_jobs: 0 },
        results: [{
          public_id: 'camp_frontend', name: 'Tuyển Frontend', status: 'active',
          job_count: 1, active_job_count: 1, headcount: 2, candidate_count: 1,
          candidate_previews: [{
            public_id: 'candidate_frontend', full_name: 'Nguyễn Minh Anh', avatar_url: '',
          }],
          application_submission_count: 2, application_pair_count: 2, unviewed_count: 1,
          accepted_count: 1,
          last_activity: {
            event_type: 'application_received',
            label: 'Nhận CV ứng tuyển',
            occurred_at: '2026-07-22T09:00:00+07:00',
          },
        }],
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/suggestions\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })

  await page.goto('/tuyendung/app/chien-dich')
  const statusTabs = page.getByRole('group', { name: 'Lọc chiến dịch theo trạng thái' })
  await expect(statusTabs.getByRole('button', { name: 'Tất cả 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(statusTabs.getByRole('button', { name: 'Nháp 0' })).toBeVisible()
  const attention = page.getByRole('group', { name: 'Lọc nhanh chiến dịch cần xử lý' })
  await expect(attention.getByRole('button', { name: /CV chưa xem\s*1/ })).toBeEnabled()
  await expect(attention.getByRole('button', { name: /Có tin hết hạn\s*0/ })).toHaveAttribute('aria-pressed', 'false')
  const row = page.getByTestId('campaign-row-camp_frontend')
  await expect(row.getByRole('link', { name: 'Tuyển Frontend' })).toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_frontend')
  await expect(row.getByText('Đã tuyển 1/2')).toBeVisible()
  await expect(row.getByText('Nhận CV ứng tuyển')).toBeVisible()
  await expect(row.getByRole('link', { name: 'Xem 1 CV mới' })).toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_frontend?active_tab=apply_cv')
  await expect(page.getByRole('switch')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Sửa chiến dịch' })).toHaveCount(0)
  await expectNoHorizontalOverflow(page)

  await statusTabs.getByRole('button', { name: 'Đang chạy 1' }).click()
  await expect(page).toHaveURL(/status=active/)
  await expect(statusTabs.getByRole('button', { name: 'Đang chạy 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => listRequests.at(-1)?.get('status')).toBe('active')

  await attention.getByRole('button', { name: /CV chưa xem/ }).click()
  await expect(page).toHaveURL(/scope=needs_review/)
  await expect.poll(() => listRequests.at(-1)?.get('scope')).toBe('needs_review')

  await page.getByRole('button', { name: 'Tạo chiến dịch' }).click()
  await expect(page.getByRole('dialog', { name: 'Tạo chiến dịch tuyển dụng' })).toBeVisible()
  await expect(page).toHaveURL(/scope=needs_review/)
})

async function mockDraftCampaignPage(page, { campaign, launch, onSelect, onLaunch }) {
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ public_id: 'rec_campaign', ...READY_EMPLOYER_READINESS }) })
  })
  await page.route(`http://localhost:8000/api/employer/campaigns/${campaign.public_id}/`, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(campaign) })
  })
  await page.route(`http://localhost:8000/api/employer/campaigns/${campaign.public_id}/report/`, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ jobs: { total: 0 } }) })
  })
  await page.route(`http://localhost:8000/api/employer/campaigns/${campaign.public_id}/channels/`, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  await page.route('http://localhost:8000/api/employer/jobs/posting-context/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ responsibility_statement: { text: 'Tôi cam kết nội dung tin.' } }) })
  })
  await page.route(`http://localhost:8000/api/employer/campaigns/${campaign.public_id}/launch/`, async (route) => {
    const method = route.request().method()
    if (method === 'PUT') onSelect?.(route.request().postDataJSON())
    if (method === 'POST') {
      onLaunch?.(route.request().postDataJSON())
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ public_id: campaign.public_id, status: campaign.status }) })
      return
    }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(launch()) })
  })
}

test('employer campaign: create in one dialog, then add jobs and launch from the campaign page', { tag: '@responsive' }, async ({ page }) => {
  const created = []
  const selections = []
  const launches = []
  const campaign = { public_id: 'camp_new', name: 'Tuyển Backend Q1', status: 'draft', is_continuous: true, job_count: 0 }
  let attached = false
  const launch = () => ({
    can_schedule: false, statement_version: '2026-11', accepted_statement_version: '', last_error: {},
    draft_jobs: [],
    attachable_jobs: [{ public_id: 'job_live', title: 'Backend Engineer', status: 'active', deadline: null, number_of_vacancies: 2, action: attached ? 'attach' : '' }],
    campaign_jobs: [],
    check: {
      ready: attached,
      job_problems: [],
      items: [
        { code: 'end_date', label: 'Thời gian: ngày kết thúc hoặc tuyển liên tục', ok: true, detail: '' },
        { code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: attached, detail: 'Chọn tin nháp để đăng hoặc tin đang hiển thị.' },
      ],
    },
  })
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/(?:\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      created.push(route.request().postDataJSON())
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(campaign) })
      return
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ count: 0, next: null, previous: null, results: [], status_counts: { all: 0 }, attention_counts: {} }),
    })
  })
  await mockDraftCampaignPage(page, {
    campaign,
    launch,
    onSelect: (body) => { selections.push(body); attached = body.attach_job_ids.length > 0 },
    onLaunch: (body) => launches.push(body),
  })

  await page.goto('/tuyendung/app/chien-dich')
  await page.getByRole('button', { name: 'Tạo chiến dịch' }).first().click()
  const createDialog = page.getByRole('dialog', { name: 'Tạo chiến dịch tuyển dụng' })
  await createDialog.getByRole('textbox', { name: /Tên chiến dịch/ }).fill('Tuyển Backend Q1')
  await createDialog.getByRole('button', { name: 'Tuyển liên tục' }).click()
  await createDialog.getByRole('button', { name: 'Tạo chiến dịch' }).click()
  await expect(page).toHaveURL(/\/tuyendung\/app\/chien-dich\/camp_new$/)
  expect(created).toEqual([expect.objectContaining({ name: 'Tuyển Backend Q1', is_continuous: true })])

  const checklist = page.getByTestId('campaign-launch-checklist')
  await expect(checklist.getByRole('heading', { name: 'Còn 1 việc trước khi kích hoạt' })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await checklist.getByRole('button', { name: 'Thêm tin tuyển dụng' }).click()
  const addDialog = page.getByRole('dialog', { name: 'Thêm tin vào chiến dịch' })
  await expect(addDialog.getByRole('button', { name: /Tạo tin mới/ })).toBeVisible()
  await addDialog.getByRole('button', { name: /Chọn tin có sẵn/ }).click()
  const pickDialog = page.getByRole('dialog', { name: 'Chọn tin có sẵn' })
  await pickDialog.getByRole('checkbox', { name: /Backend Engineer/ }).click()
  await pickDialog.getByRole('button', { name: 'Thêm 1 tin' }).click()
  await expect(pickDialog).toBeHidden()
  expect(selections).toEqual([{ publish_job_ids: [], attach_job_ids: ['job_live'] }])
  await expect(checklist.getByRole('heading', { name: 'Mọi điều kiện đã đạt.' })).toBeVisible()

  await page.getByRole('button', { name: 'Kích hoạt chiến dịch' }).click()
  const launchDialog = page.getByRole('dialog', { name: 'Kích hoạt chiến dịch' })
  await expect(launchDialog.getByRole('button', { name: 'Kích hoạt chiến dịch' })).toBeDisabled()
  await launchDialog.getByText('Tôi cam kết nội dung tin.').click()
  await launchDialog.getByRole('button', { name: 'Kích hoạt chiến dịch' }).click()
  await expect(launchDialog).toBeHidden()
  expect(launches).toEqual([{ mode: 'now', accepted_statement_version: '2026-11' }])
})

test('employer campaign page: a late deadline is fixed in place and job edits return to the campaign', { tag: '@responsive' }, async ({ page }) => {
  const dayKey = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const end = dayKey(10)
  let deadline = dayKey(20)
  const patches = []
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await mockDraftCampaignPage(page, {
    campaign: { public_id: 'camp_setup', name: 'Tuyển Backend Q1', status: 'draft', target_date: end, is_continuous: false, start_date: null },
    launch: () => ({
      can_schedule: false, statement_version: '2026-11', accepted_statement_version: '', last_error: {},
      draft_jobs: [{ public_id: 'job_late', title: 'Backend Engineer', status: 'draft', deadline, number_of_vacancies: 2, action: 'publish' }],
      attachable_jobs: [], campaign_jobs: [],
      check: { ready: false, job_problems: [], items: [] },
    }),
  })
  await page.route('http://localhost:8000/api/employer/jobs/job_late/', async (route) => {
    const body = route.request().postDataJSON()
    patches.push(body)
    deadline = body.deadline
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ public_id: 'job_late', status: 'draft', deadline }) })
  })

  const pageUrl = '/tuyendung/app/chien-dich/camp_setup?active_tab=job'
  await page.goto(pageUrl)
  const row = page.getByRole('listitem').filter({ hasText: 'Backend Engineer' })
  await expect(row.getByText('Hạn nộp sau ngày kết thúc chiến dịch, cần sửa trước khi kích hoạt.')).toBeVisible()
  await expect(row.getByRole('link', { name: 'Sửa tin' }))
    .toHaveAttribute('href', `/tuyendung/app/tin-tuyen-dung/job_late/chinh-sua?returnUrl=${encodeURIComponent(pageUrl)}`)
  await expectNoHorizontalOverflow(page)

  await row.getByRole('button', { name: 'Sửa hạn nộp' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa hạn nhận hồ sơ' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Lưu hạn nộp' }).click()
  await expect(dialog).toBeHidden()
  expect(patches).toEqual([{ deadline: end }])
  await expect(row.getByText('Hạn nộp sau ngày kết thúc chiến dịch, cần sửa trước khi kích hoạt.')).toBeHidden()
  await expect(row.getByRole('button', { name: 'Sửa hạn nộp' })).toHaveCount(0)
  await expect(page).toHaveURL(pageUrl)
})

test('employer campaign detail: TopCV-style workspace is responsive and uses API data', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_campaign',
        ...READY_EMPLOYER_READINESS,
        onboarding: { verification_completed: true },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/camp_frontend/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'camp_frontend', name: 'Tuyển Frontend', status: 'active', headcount: 2,
        created_at: '2026-07-01T08:00:00+07:00',
        updated_at: '2026-07-20T10:00:00+07:00',
        job_count: 2, candidate_count: 1, application_submission_count: 2,
        application_pair_count: 1,
        unviewed_count: 1, accepted_count: 1,
        last_activity: {
          event_type: 'application_received',
          label: 'Nhận CV ứng tuyển',
          occurred_at: '2026-07-22T09:00:00+07:00',
        },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/camp_frontend/report/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        candidate_count: 1,
        application_submission_count: 2,
        application_pair_count: 1,
        unviewed_count: 1,
        unanswered_count: 1,
        accepted_count: 1,
        applications: { total: 2, new: 1 },
        jobs: { total: 2, active: 1, draft: 1 },
        funnel: { submitted: 1, viewed: 1 },
        daily_applications: [
          { date: '2026-07-16', count: 0 },
          { date: '2026-07-17', count: 1 },
          { date: '2026-07-18', count: 0 },
          { date: '2026-07-19', count: 0 },
          { date: '2026-07-20', count: 1 },
          { date: '2026-07-21', count: 0 },
          { date: '2026-07-22', count: 0 },
        ],
      }),
    })
  })
  let performanceDays = 7
  let performanceJob = null
  let performanceRequestCount = 0
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/camp_frontend\/job-performance\/(?:\?.*)?$/, async (route) => {
    const params = new URL(route.request().url()).searchParams
    const days = Number(params.get('days') || 7)
    const jobPublicId = params.get('job')
    performanceDays = days
    performanceJob = jobPublicId
    performanceRequestCount += 1
    const jobs = [
      {
        public_id: 'jb_frontend', slug: 'ky-su-frontend', title: 'Kỹ sư Frontend', status: 'active',
        deadline: '2026-08-31', is_expired: false, available: true,
        impressions: 120, views: 40, applications: 3, view_rate: 33.33, application_rate: 7.5,
      },
      {
        public_id: 'job_backend', slug: 'backend-engineer', title: 'Backend Engineer', status: 'draft',
        deadline: '2026-09-15', is_expired: false, available: true,
        impressions: 30, views: 10, applications: 1, view_rate: 33.33, application_rate: 10,
      },
    ]
    const selectedJob = jobs.find((job) => job.public_id === jobPublicId)
    const summary = selectedJob
      ? {
          impressions: selectedJob.impressions,
          views: selectedJob.views,
          applications: selectedJob.applications,
          view_rate: selectedJob.view_rate,
          application_rate: selectedJob.application_rate,
        }
      : { impressions: 150, views: 50, applications: 4, view_rate: 33.33, application_rate: 8 }
    const daily = Array.from({ length: days }, (_, index) => ({
      date: new Date(Date.UTC(2026, 6, 22 - (days - 1 - index))).toISOString().slice(0, 10),
      available: true,
      impressions: index === days - 1 ? summary.impressions : 0,
      views: index === days - 1 ? summary.views : 0,
      applications: index === days - 1 ? summary.applications : 0,
    }))
    jobs.forEach((job) => { job.data_available_from = daily[0].date })
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        campaign_public_id: 'camp_frontend',
        range: { days, start: daily[0].date, end: daily[daily.length - 1].date },
        data_available_from: daily[0].date,
        scope: selectedJob
          ? {
              type: 'job',
              job_public_id: selectedJob.public_id,
              job_title: selectedJob.title,
              included_job_count: 1,
              total_job_count: 2,
            }
          : {
              type: 'all_jobs',
              job_public_id: null,
              job_title: null,
              included_job_count: 2,
              total_job_count: 2,
            },
        summary,
        daily,
        jobs,
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        count: 1,
        next: null,
        previous: null,
        results: [{
          public_id: 'app_frontend', candidate_name: 'Trần Minh', candidate_email: 'minh@example.com',
          job_title: 'Kỹ sư Frontend', submitted_cv_title: 'CV Frontend 2026', status: 'submitted',
          applied_at: '2026-07-22T09:00:00+07:00',
        }],
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        results: [{
          public_id: 'jb_frontend', title: 'Kỹ sư Frontend', status: 'active',
          application_count: 2, view_count: 18, deadline: '2026-08-31',
        }],
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/camp_frontend\/activities\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        count: 2,
        next: null,
        previous: null,
        results: [
          {
            id: 2,
            group: 'application',
            group_label: 'Ứng viên',
            event_type: 'application_received',
            event_label: 'Nhận CV ứng tuyển',
            actor_name: null,
            subject_public_id: 'app_frontend',
            metadata: { candidate_name: 'Trần Minh', job_title: 'Kỹ sư Frontend' },
            occurred_at: '2026-07-22T09:00:00+07:00',
          },
          {
            id: 1,
            group: 'job',
            group_label: 'Tin tuyển dụng',
            event_type: 'job_status_changed',
            event_label: 'Đổi trạng thái tin',
            actor_name: 'Nhà tuyển dụng',
            subject_public_id: 'jb_frontend',
            metadata: { title: 'Kỹ sư Frontend', from_status: 'pending', to_status: 'active' },
            occurred_at: '2026-07-21T16:30:00+07:00',
          },
        ],
      }),
    })
  })

  const compactCampaignTabs = page.viewportSize().width < 640
  const chooseCampaignTab = async (label) => {
    await page.getByRole('tab', { name: label }).click()
  }

  await page.goto('/tuyendung/app/chien-dich/camp_frontend')

  await expect(page.getByRole('main').getByRole('heading', { name: 'Tuyển Frontend' })).toBeVisible()
  await expect(page.getByTestId('campaign-hero')).toContainText('camp_frontend')
  await expect(page.getByRole('button', { name: 'Sửa thông tin' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thao tác khác' })).toBeVisible()
  await expect(page.getByTestId('campaign-hero')).toContainText('Cần 2 người (tổng 2 tin)')
  await expect(page.getByRole('link', { name: 'Đăng thêm tin' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi?campaign=camp_frontend')
  await expect(page.getByRole('link', { name: 'Về danh sách chiến dịch' })).toHaveAttribute('href', '/tuyendung/app/chien-dich')
  await expect(page.getByText('Ứng viên duy nhất', { exact: true })).toBeVisible()
  await expect(page.getByText('Hồ sơ mới / chưa xem')).toBeVisible()
  await expect(page.getByText('Phân bổ trạng thái hồ sơ')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Biểu đồ lượt hiển thị, lượt xem và lượt ứng tuyển' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true')
  await expectNoHorizontalOverflow(page)

  await chooseCampaignTab('CV ứng tuyển')
  await expect(page).toHaveURL(/active_tab=apply_cv/)
  await expect(page.getByPlaceholder('Tìm ứng viên, CV hoặc tin...')).toBeVisible()
  await expect(page.getByText('Tìm thấy 1 hồ sơ ứng tuyển')).toBeVisible()
  await expect(page.getByRole('button', { name: /Hồ sơ chưa xem\s*1/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xuất danh sách CV' })).toBeEnabled()
  await expect(page.getByText('Trần Minh')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Xử lý' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Chi tiết' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mở trong CV ứng tuyển' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?campaign=camp_frontend')
  await expectNoHorizontalOverflow(page)

  await chooseCampaignTab('Tin tuyển dụng')
  await expect(page).toHaveURL(/active_tab=job/)
  const reportHeader = page.getByText('Báo cáo Tin tuyển dụng:', { exact: true }).locator('..')
  await expect(reportHeader).toContainText('Tất cả 2 tin trong chiến dịch')
  await expect(page.getByText('Các chỉ số và biểu đồ đang tổng hợp toàn bộ 2 tin tuyển dụng.', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Biểu đồ lượt hiển thị, lượt xem và lượt ứng tuyển' })).toBeVisible()
  if (compactCampaignTabs) {
    await page.getByTestId('campaign-chart-hit-0').click({ force: true })
  } else {
    await page.getByTestId('campaign-chart-hit-0').hover({ force: true })
  }
  await expect(page.getByTestId('campaign-performance-tooltip')).toContainText('16/07/2026 00:00')
  await expect(page.getByTestId('campaign-performance-tooltip')).toContainText('Lượt hiển thị')
  await expect(page.getByTestId('campaign-performance-tooltip')).toContainText('Lượt xem')
  await expect(page.getByTestId('campaign-performance-tooltip')).toContainText('Lượt ứng tuyển')
  await expect(page.getByRole('link', { name: 'Kiểm tra CV' })).toBeVisible()
  if (page.viewportSize().width >= 640) {
    await expect(page.getByRole('columnheader', { name: 'Số lần hiển thị' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /Tỷ lệ ứng tuyển/ })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: 'Chỉnh sửa Kỹ sư Frontend' })).toBeVisible()
  await page.getByRole('button', { name: 'Mở thao tác cho Kỹ sư Frontend' }).click()
  const publicJobItem = page.getByRole('menuitem', { name: 'Xem tin tuyển dụng' })
  await expect(publicJobItem).toHaveAttribute('href', '/viec-lam/ky-su-frontend')
  await expect(publicJobItem).toHaveAttribute('target', '_blank')
  await page.keyboard.press('Escape')
  await expect(publicJobItem).toBeHidden()
  const performanceTable = page.getByTestId('campaign-performance-table')
  await expect(performanceTable.getByRole('link', { name: 'Kỹ sư Frontend', exact: true })).toBeVisible()
  await expect(performanceTable.getByRole('link', { name: 'Backend Engineer', exact: true })).toBeVisible()
  const impressionsMetric = page.locator('.ds-stat').filter({ hasText: 'Lượt hiển thị' })
  const viewsMetric = page.locator('.ds-stat').filter({ hasText: 'Lượt xem tin' })
  const applicationsMetric = page.locator('.ds-stat').filter({ hasText: 'Lượt ứng tuyển' })
  await expect(impressionsMetric).toContainText('150')
  await expectNoHorizontalOverflow(page)

  await performanceTable.getByRole('button', { name: 'Xem báo cáo Backend Engineer' }).click()
  await expect.poll(() => performanceJob).toBe('job_backend')
  await expect(reportHeader).toContainText('Backend Engineer')
  await expect(page.getByText('Các chỉ số và biểu đồ đang hiển thị riêng tin đã chọn.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xem báo cáo tổng hợp' })).toBeVisible()
  await expect(impressionsMetric).toContainText('30')
  await expect(viewsMetric).toContainText('10')
  await expect(applicationsMetric).toContainText('1')

  const requestsBeforeStatusFilter = performanceRequestCount
  await page.getByRole('combobox', { name: 'Lọc bảng theo trạng thái' }).click()
  await page.getByRole('option', { name: 'Đang tuyển', exact: true }).click()
  await expect(performanceTable.getByRole('link', { name: 'Kỹ sư Frontend', exact: true })).toBeVisible()
  await expect(performanceTable.getByRole('link', { name: 'Backend Engineer', exact: true })).toHaveCount(0)
  expect(performanceRequestCount).toBe(requestsBeforeStatusFilter)
  await expect(reportHeader).toContainText('Backend Engineer')
  await expect(impressionsMetric).toContainText('30')
  await expectNoHorizontalOverflow(page)

  await page.getByRole('group', { name: 'Khoảng thời gian báo cáo' }).getByRole('button', { name: '30 ngày qua' }).click()
  await expect.poll(() => performanceDays).toBe(30)
  await expect.poll(() => performanceJob).toBe('job_backend')
  await expect(page.getByRole('img', { name: 'Biểu đồ lượt hiển thị, lượt xem và lượt ứng tuyển' })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.getByRole('button', { name: 'Xem báo cáo tổng hợp' }).click()
  await expect.poll(() => performanceJob).toBe(null)
  await expect(reportHeader).toContainText('Tất cả 2 tin trong chiến dịch')
  await expect(impressionsMetric).toContainText('150')
  await expectNoHorizontalOverflow(page)

  await chooseCampaignTab('Lịch sử hoạt động')
  await expect(page).toHaveURL(/active_tab=activity/)
  await expect(page.getByRole('heading', { name: 'Lịch sử hoạt động' })).toBeVisible()
  const activityGroups = page.getByRole('group', { name: 'Lọc nhóm hoạt động' })
  await expect(activityGroups.getByRole('button', { name: 'Tất cả' })).toHaveAttribute('aria-pressed', 'true')
  await expect(activityGroups.getByRole('button', { name: 'Tin tuyển dụng' })).toBeVisible()
  await expect(
    page.getByTestId('activity-day-2026-07-22').getByText('Nhận CV ứng tuyển', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByTestId('activity-day-2026-07-22').getByText('bởi Hệ thống', { exact: true }),
  ).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer company settings: recent catalogue and full create form are responsive', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_company', company: null, company_role: 'member', membership_status: 'pending',
        onboarding: { phone_verified: true, company_linked: false },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/industries/all/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 1, name: 'IT - Phần mềm', slug: 'it-phan-mem' }]) })
  })
  await page.route('http://localhost:8000/api/employer/company/catalogs/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        business_types: [{ value: 'enterprise', label: 'Doanh nghiệp' }, { value: 'household', label: 'Hộ kinh doanh' }],
        company_sizes: [{ value: '25-99', label: '25 - 99 nhân viên' }],
        markets: [{ value: 'domestic', label: 'Nội địa' }],
        target_customers: [{ value: 'b2b', label: 'B2B' }],
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/company\/search\/.*/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        count: 1, next: null, previous: null,
        results: [{
          public_id: 'co_recent', company_name: 'Công ty mới nhất', trade_name: 'Recent Co',
          tax_code: '0101234567', address: 'Hà Nội', company_size: '25-99', logo_url: '',
          industries_detail: [{ id: 1, name: 'IT - Phần mềm' }],
        }],
      }),
    })
  })

  await page.goto('/tuyendung/app/cai-dat/cong-ty')

  await expect(page.getByText('Lưu ý!')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Công ty mới tạo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Công ty mới nhất' })).toBeVisible()
  await expect(page.getByText('25-99 nhân viên')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chọn' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('radio', { name: /Tạo công ty mới/ }).click()
  await expect(page.getByText('Chọn logo', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Mã số thuế')).toBeVisible()
  await expect(page.getByRole('link', { name: /Tra cứu.*thuế/i })).toHaveCount(0)
  await expect(page.getByText('Năm thành lập')).toHaveCount(0)
  await expect(page.getByRole('toolbar', { name: 'Công cụ định dạng văn bản' })).toHaveCount(2)
  await expect(page.getByRole('button', { name: /Lưu và liên kết công ty/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await page.getByRole('radio', { name: 'Hộ kinh doanh' }).click()
  await expect(page.getByLabel(/Mã số thuế người đại diện/)).toBeVisible()
  await expect(page.getByLabel(/Tên hộ kinh doanh/)).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer company settings: pending values remain editable without creating another request', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  const company = {
    public_id: 'co_pending',
    company_name: 'FE Credit',
    trade_name: 'FE Credit',
    trade_name_same_as_registered: true,
    tax_code: '0101234567',
    business_type: 'enterprise',
    logo_url: '',
    has_no_logo: true,
    website_url: 'https://fecredit.vn/',
    has_no_website: false,
    email: 'hr@fecredit.vn',
    phone: '0912345678',
    address: 'TP.HCM',
    company_size: '25-99',
    description: '<p>Giới thiệu công ty</p>',
    employee_benefits: '',
    markets: ['domestic'],
    target_customers: ['b2b'],
    industries_detail: [{ id: 1, name: 'Tài chính', is_primary: true }],
    primary_industry_id: 1,
    images: [],
  }
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_pending',
        company,
        company_role: 'owner',
        onboarding: { company_linked: true },
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/industries/all/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 1, name: 'Tài chính', slug: 'tai-chinh' }]) })
  })
  await page.route('http://localhost:8000/api/employer/company/catalogs/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        business_types: [{ value: 'enterprise', label: 'Doanh nghiệp' }],
        company_sizes: [{ value: '25-99', label: '25 - 99 nhân viên' }],
        markets: [{ value: 'domestic', label: 'Nội địa' }],
        target_customers: [{ value: 'b2b', label: 'B2B' }],
      }),
    })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/company\/update-requests\/(?:\?.*)?$/, async (route) => {
    const scope = new URL(route.request().url()).searchParams.get('scope')
    const pendingRequest = {
      public_id: 'cur_pending',
      status: 'pending',
      changes: {
        website_url: 'https://fecredit.vn/abc',
        gallery_additions: ['employers/co_pending/gallerys/office.png'],
      },
      media_previews: {
        gallery_additions: ['http://localhost:8000/media/employers/co_pending/gallerys/office.png'],
      },
      revision: 1,
      lock_version: 0,
      documents: [],
      submitted_at: '2026-07-25T10:00:00Z',
      requested_by_summary: { public_id: 'usr_pending', display_name: 'Nguyễn An' },
    }
    const rejectedRequest = {
      public_id: 'cur_rejected',
      status: 'rejected',
      changes: { trade_name: 'Tên cũ đã bị từ chối' },
      review_note: 'Lý do từ chối của yêu cầu trước.',
      submitted_at: '2026-07-24T10:00:00Z',
      requested_by_summary: { public_id: 'usr_pending', display_name: 'Nguyễn An' },
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(scope === 'mine' ? [pendingRequest] : [pendingRequest, rejectedRequest]),
    })
  })
  await page.route('http://localhost:8000/api/employer/company/documents/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })

  await page.goto('/tuyendung/app/cai-dat/cong-ty')
  const mineRequest = page.getByRole('region', { name: 'Yêu cầu của tôi' })
  await expect(mineRequest.getByText('Đang xử lý', { exact: true })).toBeVisible()
  await expect(mineRequest.getByText('Bị từ chối', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Lịch sử yêu cầu chỉnh sửa công ty' })).toHaveCount(0)
  await expect(page.getByText('Lý do từ chối của yêu cầu trước.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Chỉnh sửa yêu cầu' })).toBeEnabled()
  await page.getByRole('button', { name: 'Chỉnh sửa yêu cầu' }).click()

  await expect(page).toHaveURL(/\?update=true/)
  await expect(page.getByRole('button', { name: 'Quay lại thông tin công ty' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu cập nhật' })).toBeDisabled()
  await expect(page.getByRole('textbox', { name: /^Website/ })).toHaveValue('https://fecredit.vn/abc')
  await expect(page.getByRole('img', { name: 'Ảnh công ty đang chờ duyệt 1' })).toHaveAttribute(
    'src',
    'http://localhost:8000/media/employers/co_pending/gallerys/office.png',
  )
  await expect(page.getByText('Chờ duyệt')).toBeVisible()
  await page.getByLabel('Tên công ty').fill('FE Credit mới')
  await page.getByRole('button', { name: 'Gửi yêu cầu cập nhật' }).click()
  await expect(page.getByRole('dialog', { name: 'Xác nhận thay đổi thông tin pháp lý' })).toBeVisible()
  await expect(page.getByLabel('Lý do thay đổi')).toBeVisible()
  await expect(page.getByText('Giấy đăng ký doanh nghiệp hoặc giấy tờ tương đương')).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('employer company page: hiding a section updates the preview and saves the layout', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  let layout = {
    section_order: ['about', 'jobs', 'benefits'],
    hidden_sections: [],
    accent: 'brand',
    pinned_job_public_ids: [],
    lock_version: 3,
  }
  const workspace = () => ({
    company: { public_id: 'co_acme', slug: 'acme', display_name: 'ACME Việt Nam', public_path: '/cong-ty/acme', is_public: true, is_indexable: true },
    permissions: { can_view: true, can_edit_layout: true, can_edit_content: true, can_manage_editors: true, blockers: [] },
    registry: {
      sections: [
        { key: 'about', title: 'Giới thiệu công ty', zone: 'main', always_on: false },
        { key: 'jobs', title: 'Việc làm đang tuyển', zone: 'main', always_on: true },
        { key: 'benefits', title: 'Phúc lợi', zone: 'main', always_on: false },
        { key: 'general_info', title: 'Thông tin chung', zone: 'sidebar', always_on: true },
      ],
      accents: [
        { key: 'brand', label: 'Xanh ProCV', primary: '#00b14f', hover: '#008a3e', soft: '#f0fbf5' },
        { key: 'ocean', label: 'Xanh biển', primary: '#0b6bcb', hover: '#084f96', soft: '#eef6ff' },
      ],
      limits: { pinned_jobs: 3 },
    },
    layout,
    pinned_jobs: [],
    content: {
      public_id: 'co_acme',
      slug: 'acme',
      identity: { display_name: 'ACME Việt Nam', legal_name: 'Công ty TNHH ACME Việt Nam', logo_url: '', cover_image_url: '', website_url: '', industries: [] },
      stats: { active_public_job_count: 5, follower_count: 12 },
      theme: { accent: { key: 'brand', primary: '#00b14f', hover: '#008a3e', soft: '#f0fbf5' } },
      sections: [
        { key: 'about', type: 'rich_text', title: 'Giới thiệu công ty', body_html: '<p>Chúng tôi làm phần mềm.</p>' },
        { key: 'jobs', type: 'jobs', title: 'Việc làm đang tuyển' },
        { key: 'benefits', type: 'rich_text', title: 'Phúc lợi', body_html: '<p>Bảo hiểm sức khoẻ.</p>' },
      ],
      sidebar: [
        { key: 'general_info', type: 'facts', title: 'Thông tin chung', items: [{ key: 'company_size', label: 'Quy mô', value: '25 - 99 nhân viên' }] },
      ],
    },
    stats: { follower_count: 12, active_public_job_count: 5 },
  })
  const patches = []
  await page.route('http://localhost:8000/api/employer/company/page/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(workspace()) })
  })
  await page.route('http://localhost:8000/api/employer/company/page/layout/', async (route) => {
    const body = route.request().postDataJSON()
    patches.push({ method: route.request().method(), body })
    layout = { ...layout, ...body, lock_version: layout.lock_version + 1 }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(workspace()) })
  })

  await page.goto('/tuyendung/app/trang-cong-ty')

  await expect(page.getByRole('heading', { level: 1, name: 'Trang công ty' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Xem trang công khai/ })).toHaveAttribute('href', '/cong-ty/acme')
  const save = page.getByRole('button', { name: 'Lưu thay đổi' })
  await expect(save).toBeDisabled()
  const sideBySide = page.viewportSize().width >= 1280
  const preview = sideBySide
    ? page.getByRole('complementary', { name: 'Xem trước trang công ty' })
    : page.getByRole('dialog', { name: 'Xem trước trang công ty' })
  if (sideBySide) await expect(preview.getByRole('region', { name: 'Phúc lợi' })).toBeVisible()

  await page.getByRole('switch', { name: 'Hiển thị Phúc lợi' }).click()
  await expect(page.getByText('Có thay đổi chưa lưu.')).toBeVisible()
  if (!sideBySide) await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(preview.getByRole('region', { name: 'Giới thiệu công ty' })).toBeVisible()
  await expect(preview.getByRole('region', { name: 'Phúc lợi' })).toHaveCount(0)
  if (!sideBySide) await preview.getByRole('button', { name: 'Đóng' }).click()
  await expectNoHorizontalOverflow(page)

  await save.click()

  await expect(page.getByText('Bố cục đang khớp với trang công khai.')).toBeVisible()
  expect(patches).toEqual([{ method: 'PATCH', body: { lock_version: 3, hidden_sections: ['benefits'] } }])
  await expect(page.getByRole('switch', { name: 'Hiển thị Phúc lợi' })).not.toBeChecked()
  await expect(save).toBeDisabled()
})

test('employer company page: saving the headline publishes it at once', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
  })
  let headline = ''
  const workspace = () => ({
    company: { public_id: 'co_acme', slug: 'acme', display_name: 'ACME Việt Nam', public_path: '/cong-ty/acme', is_public: true, is_indexable: true },
    permissions: { can_view: true, can_edit_layout: true, can_edit_content: true, can_manage_editors: false, blockers: [] },
    registry: {
      sections: [
        { key: 'about', title: 'Giới thiệu công ty', zone: 'main', always_on: false },
        { key: 'jobs', title: 'Việc làm đang tuyển', zone: 'main', always_on: true },
        { key: 'general_info', title: 'Thông tin chung', zone: 'sidebar', always_on: true },
      ],
      accents: [{ key: 'brand', label: 'Xanh ProCV', primary: '#00b14f', hover: '#008a3e', soft: '#f0fbf5' }],
      social_networks: [{ key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/…' }],
      limits: { pinned_jobs: 3, benefits: 8, offices: 10, gallery: 10, headline: 160 },
    },
    layout: { section_order: ['about', 'jobs'], hidden_sections: [], accent: 'brand', pinned_job_public_ids: [], lock_version: 1 },
    pinned_jobs: [],
    content: {
      public_id: 'co_acme',
      slug: 'acme',
      identity: { display_name: 'ACME Việt Nam', headline: '', legal_name: '', logo_url: '', cover_image_url: '', website_url: '', industries: [] },
      stats: { active_public_job_count: 2, follower_count: 0 },
      theme: { accent: { key: 'brand', primary: '#00b14f', hover: '#008a3e', soft: '#f0fbf5' } },
      sections: [
        { key: 'about', type: 'rich_text', title: 'Giới thiệu công ty', body_html: '<p>Chúng tôi làm phần mềm.</p>' },
        { key: 'jobs', type: 'jobs', title: 'Việc làm đang tuyển' },
      ],
      sidebar: [{ key: 'general_info', type: 'facts', title: 'Thông tin chung', items: [{ key: 'company_size', label: 'Quy mô', value: '25 - 99 nhân viên' }] }],
    },
    content_form: {
      review_mode: 'direct',
      published: {
        headline, description: '<p>Chúng tôi làm phần mềm.</p>', culture: '', employee_benefits: '', video_url: '',
        social_links: { facebook: '' }, benefits: [], offices: [], logo_url: '', cover_image_url: '', gallery: [],
      },
      pending: null,
      request: null,
      section_status: {
        hero: headline ? 'published' : 'empty', about: 'published', benefits: 'empty', culture: 'empty',
        gallery: 'empty', video: 'empty', offices: 'empty', social_links: 'empty',
      },
    },
    completeness: {
      score: headline ? 20 : 10,
      items: [
        { key: 'headline', label: 'Khẩu hiệu', done: Boolean(headline) },
        { key: 'about', label: 'Giới thiệu', done: true },
        { key: 'video', label: 'Video', done: false },
      ],
    },
    stats: { follower_count: 0, active_public_job_count: 2 },
  })
  const submissions = []
  await page.route('http://localhost:8000/api/employer/company/page/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(workspace()) })
  })
  await page.route('http://localhost:8000/api/employer/company/page/content/', async (route) => {
    const { changes } = route.request().postDataJSON()
    submissions.push(changes)
    headline = changes.headline
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...workspace(), content_change: 'cch_1' }) })
  })
  await page.route('http://localhost:8000/api/public/jobs/benefits/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 7, name: 'Bảo hiểm sức khoẻ', icon: '', category: 'welfare' }]) })
  })

  await page.goto('/tuyendung/app/trang-cong-ty')

  await expect(page.getByRole('progressbar', { name: 'Độ hoàn thiện' })).toHaveAttribute('aria-valuenow', '10')
  await page.getByRole('tab', { name: 'Nội dung' }).click()
  const hero = page.getByRole('region', { name: 'Đầu trang' })
  await expect(hero.getByText('Chưa có', { exact: true })).toBeVisible()
  await hero.getByLabel('Khẩu hiệu').fill('Cùng xây phần mềm cho hàng triệu người')
  await hero.getByRole('button', { name: 'Lưu Đầu trang' }).click()

  await expect(hero.getByText('Đã công khai', { exact: true })).toBeVisible()
  await expect(hero.getByLabel('Khẩu hiệu')).toHaveValue('Cùng xây phần mềm cho hàng triệu người')
  await expect(page.getByRole('region', { name: 'Yêu cầu cập nhật nội dung' })).toHaveCount(0)
  expect(submissions).toEqual([{ headline: 'Cùng xây phần mềm cho hàng triệu người' }])
  await expectNoHorizontalOverflow(page)
})

test('employer review link: invited reviewer reads the original CV and sends a scorecard', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  const submitted = []
  await page.route('http://localhost:8000/api/public/application-reviews/expired-token/', async (route) => {
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"Not found."}' })
  })
  await page.route('http://localhost:8000/api/public/application-reviews/review-token/', async (route) => {
    if (route.request().method() === 'PUT') {
      submitted.push(route.request().postDataJSON())
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ ...submitted.at(-1), reviewer_name: 'Anh Minh', recommendation_label: 'Nên tuyển', updated_at: '2026-11-15T10:00:00+07:00' }),
      })
      return
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        reviewer_name: 'Anh Minh', message: 'Nhờ anh xem kinh nghiệm SQL.', expires_at: '2026-11-22T10:00:00+07:00',
        job_title: 'Data Engineer', company_name: 'Review Co', candidate_name: 'Trần Bình', submitted_cv_title: 'CV Data',
        review: null, interview: null, has_source_file: false, profile: null,
        cv: {
          schema_version: 1, template_renderer_key: 'single_column_v1', assets: {},
          content_json: {
            personal_info: { full_name: 'Trần Bình', headline: 'Data Engineer', email: 'binh@example.com', phone: '0901234567', address: '' },
            sections: [{ instance_id: 'summary_1', section_key: 'summary', title: 'Tóm tắt', enabled: true, items: [{ item_id: 's1', value: '5 năm làm dữ liệu.' }] }],
          },
          layout_json: { regions: [{ id: 'main', width_percent: 100, section_instance_ids: ['summary_1'] }] },
          style_json: { theme_color: '#059669', font_family: 'Roboto', font_scale: 1, line_height: 1.4 },
        },
      }),
    })
  })

  await page.goto('/tuyendung/danh-gia-ho-so/review-token')
  await expect(page.getByRole('heading', { name: 'Trần Bình — Data Engineer' })).toBeVisible()
  await expect(page.getByText(/Vui lòng không chuyển tiếp link này/)).toBeVisible()
  await expect(page.getByLabel('Xem trước CV single_column_v1 trang 1')).toBeVisible()
  await page.getByText('Nên tuyển', { exact: true }).click()
  await page.getByLabel('Điểm mạnh').fill('SQL tốt')
  await page.getByRole('button', { name: 'Gửi đánh giá' }).click()
  await expect(page.getByText('Bạn đã gửi đánh giá')).toBeVisible()
  expect(submitted).toEqual([{ recommendation: 'yes', rating: null, strengths: 'SQL tốt', concerns: '' }])
  await expectNoHorizontalOverflow(page)

  await page.goto('/tuyendung/danh-gia-ho-so/expired-token')
  await expect(page.getByText('Link đánh giá không còn hiệu lực')).toBeVisible()
})

test('employer blocklist: blocked candidates are listed and can be lifted', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'rec_blocks', ...READY_EMPLOYER_READINESS, onboarding: { verification_completed: true } }),
    })
  })
  let blocks = [{
    public_id: 'cbk_1', candidate_name: 'Nguyễn Spam', candidate_email: 'spam@example.com', reason: 'spam',
    reason_label: 'Ứng tuyển hàng loạt, không phù hợp', note: 'Nộp 8 tin trong 2 ngày', source_job_title: 'Kế toán',
    expires_at: null, created_at: '2026-11-15T09:00:00+07:00', blocked_by_name: 'HR A', can_lift: true,
  }]
  await page.route(/http:\/\/localhost:8000\/api\/employer\/candidate-blocks\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ count: blocks.length, results: blocks }) })
  })
  await page.route('http://localhost:8000/api/employer/candidate-blocks/cbk_1/lift/', async (route) => {
    blocks = []
    await route.fulfill({ contentType: 'application/json', body: '{}' })
  })

  await page.goto('/tuyendung/app/ung-vien-bi-chan')
  await expect(page.getByRole('heading', { name: 'Danh sách đen' })).toBeVisible()
  await expect(page.getByText('Nguyễn Spam')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Gỡ chặn' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Gỡ chặn' }).click()
  await expect(page.getByText('Công ty chưa chặn ứng viên nào')).toBeVisible()
})

test('employer CV connection requests: sidebar entry, filters and messaging', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'rec_connect', ...READY_EMPLOYER_READINESS, onboarding: { verification_completed: true } }),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/options/', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ public_id: 'cmp_1', name: 'Tuyển Backend' }]) })
  })
  const requested = []
  await page.route(/http:\/\/localhost:8000\/api\/employer\/connection-invitations\/(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url())
    requested.push(Object.fromEntries(url.searchParams))
    const rows = [
      {
        public_id: 'csi_1', code: 'UV-AB12CD', job: { public_id: 'jb_1', title: 'Backend Engineer' },
        campaign: { public_id: 'cmp_1', name: 'Tuyển Backend' }, status: 'accepted',
        invited_at: '2026-12-01T08:00:00+07:00', responded_at: '2026-12-02T08:00:00+07:00',
      },
      {
        public_id: 'csi_2', code: 'UV-ZZ9900', job: { public_id: 'jb_2', title: 'Kế toán tổng hợp' },
        campaign: null, status: 'pending', invited_at: '2026-11-28T08:00:00+07:00', responded_at: null,
      },
    ].filter((row) => !url.searchParams.get('status') || row.status === url.searchParams.get('status'))
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ count: rows.length, results: rows }) })
  })

  await page.goto('/tuyendung/app/tong-quan')
  const nav = await openWorkspaceNav(page)
  await expect(nav.getByRole('link', { name: 'Quản lý CV', exact: true })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen')
  await nav.getByRole('button', { name: 'Mục con của Quản lý CV', exact: true }).click()
  await expect(nav.getByRole('button', { name: 'Mục con của Quản lý CV', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await nav.getByRole('link', { name: 'Quản lý yêu cầu kết nối CV' }).click()

  await expect(page.getByRole('heading', { name: 'Quản lý yêu cầu kết nối CV' })).toBeVisible()
  await expect(page.getByText('Tìm thấy 2 ứng viên')).toBeVisible()
  await expect(page.getByText('UV-AB12CD').first()).toBeVisible()
  await expectNoHorizontalOverflow(page)

  await pickOption(page, page.getByRole('combobox', { name: 'Trạng thái kết nối' }), 'Đã đồng ý')
  await expect(page.getByText('Tìm thấy 1 ứng viên')).toBeVisible()
  await expect(page).toHaveURL(/status=accepted/)

  await page.getByRole('button', { name: 'Thời gian gửi' }).click()
  await page.getByRole('button', { name: '7 ngày qua' }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Thời gian gửi' })).toHaveText('7 ngày qua')
  await expect.poll(() => requested.at(-1)).toMatchObject({ status: 'accepted', invited_from: expect.any(String), invited_to: expect.any(String) })
  await expectNoHorizontalOverflow(page)
})

test('employer talent pool: suggestions for a job and an invitation', { tag: '@responsive' }, async ({ page }) => {
  await mockPublicApi(page)
  await setEmployerSession(page, {
    email_verified: true,
    employer_onboarding_required: false,
    employer_onboarding_step: 'complete',
    employer_verification_completed: true,
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ public_id: 'rec_pool', ...READY_EMPLOYER_READINESS, onboarding: { verification_completed: true } }),
    })
  })
  const entry = {
    public_id: 'tpe_1', candidate_name: 'Lê Tiềm Năng', candidate_email: 'tn@example.com',
    source_application_public_id: 'app_1', source_job_public_id: 'jb_old', source_job_title: 'Backend Junior',
    note: 'Tư duy tốt', tags: ['Python'], created_at: '2026-11-15T09:00:00+07:00', expires_at: '2027-11-15T09:00:00+07:00',
  }
  let invited = false
  await page.route(/http:\/\/localhost:8000\/api\/employer\/talent-pool\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ count: 1, results: [entry] }) })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/jobs\/(?:\?.*)?$/, async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ count: 1, results: [{ public_id: 'jb_new', title: 'Backend Senior' }] }) })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/talent-pool\/suggestions\/.*/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{ entry, score: 58, reasons: ['Cùng vị trí chuyên môn'], already_invited: invited }]),
    })
  })
  await page.route('http://localhost:8000/api/employer/talent-pool/tpe_1/invite/', async (route) => {
    invited = true
    await route.fulfill({ status: 204, body: '' })
  })

  await page.goto('/tuyendung/app/kho-ung-vien?job=jb_new')
  await expect(page.getByRole('heading', { name: 'Kho ứng viên tiềm năng' })).toBeVisible()
  await expect(page.getByText('Lê Tiềm Năng').first()).toBeVisible()
  await expect(page.getByText('58 điểm')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: /Mời ứng tuyển/ }).click()
  await expect(page.getByRole('button', { name: /Đã mời/ })).toBeVisible()
})
