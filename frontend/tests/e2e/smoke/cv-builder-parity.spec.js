import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

const A4_HEIGHT_PX = 1123
const AVATAR = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#94a3b8"/></svg>')}`
const paragraph = (text) => ({ format: 'rich_text_v1', content: [{ type: 'paragraph', text }] })

function cvDocument(rendererKey) {
  const twoColumns = rendererKey !== 'single_column_v1'
  const experience = Array.from({ length: 6 }, (_, index) => ({
    item_id: `experience_item_${index + 1}`,
    role: `Kỹ sư phần mềm ${index + 1}`,
    company: 'Công ty TNHH Công nghệ ABC',
    start_date: `20${10 + index}-01`,
    end_date: index === 0 ? null : `20${11 + index}-12`,
    description: paragraph('Thiết kế và vận hành dịch vụ backend, phối hợp với nhóm sản phẩm để giao tính năng đúng hạn, viết kiểm thử tự động và đo lường hiệu quả sau khi phát hành.'),
  }))
  const sections = [
    { instance_id: 'avatar_1', section_key: 'avatar', title: 'Ảnh', enabled: true, items: [] },
    { instance_id: 'nameplate_1', section_key: 'nameplate', title: 'Danh thiếp', enabled: true, items: [] },
    { instance_id: 'contact_1', section_key: 'contact', title: 'Liên hệ', enabled: true, items: [] },
    { instance_id: 'summary_1', section_key: 'summary', title: 'Mục tiêu nghề nghiệp', enabled: true, items: [{ item_id: 'summary_item_1', value: '', description: paragraph('Kỹ sư backend nhiều năm kinh nghiệm với Python, Django và PostgreSQL, mong muốn phát triển hệ thống quy mô lớn và dẫn dắt nhóm kỹ thuật.') }] },
    { instance_id: 'experience_1', section_key: 'experience', title: 'Kinh nghiệm làm việc', enabled: true, items: experience },
    { instance_id: 'education_1', section_key: 'education', title: 'Học vấn', enabled: true, items: [{ item_id: 'education_item_1', degree: 'Kỹ sư Công nghệ thông tin', institution: 'Đại học Bách khoa', start_date: '2006-09', end_date: '2011-06', description: paragraph('') }] },
    { instance_id: 'skills_1', section_key: 'skills', title: 'Kỹ năng', enabled: true, items: ['Python', 'Django', 'PostgreSQL', 'Docker', ''].map((name, index) => ({ item_id: `skills_item_${index + 1}`, name, level: name ? 4 : '' })) },
    { instance_id: 'projects_1', section_key: 'projects', title: 'Dự án', enabled: true, items: [{ item_id: 'projects_item_1', name: '', role: '', description: paragraph('') }] },
  ]
  const side = ['avatar_1', 'contact_1', 'skills_1']
  const regions = twoColumns
    ? [
        { id: 'main', row: 0, width_percent: 65, section_instance_ids: sections.map((section) => section.instance_id).filter((id) => !side.includes(id)) },
        { id: 'sidebar', row: 0, width_percent: 35, section_instance_ids: side },
      ]
    : [{ id: 'main', row: 0, width_percent: 100, section_instance_ids: sections.map((section) => section.instance_id) }]
  return {
    schema_version: 1,
    content_json: {
      schema_version: 1,
      locale: 'vi-VN',
      custom_fields: {},
      personal_info: { full_name: 'Nguyễn Minh Anh', headline: 'Kỹ sư Backend', email: 'minhanh@example.com', phone: '0901 234 567', address: 'TP. Hồ Chí Minh', date_of_birth: '', website: '', avatar_asset_id: 'avatar_print', links: [] },
      sections,
    },
    layout_json: { schema_version: 1, page: { size: 'A4', margin_mm: 12 }, regions, hidden_section_instance_ids: [] },
    style_json: { schema_version: 1, theme_color: '#0E7490', font_family: 'Roboto', font_scale: 1, line_height: 1.4, background_asset_id: null, section_overrides: {} },
  }
}

async function mockEditorApi(page, rendererKey, document) {
  const assets = { avatar_print: { public_id: 'avatar_print', kind: 'avatar', url: AVATAR } }
  await page.route(API_ROUTE, async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = path === '/api/auth/refresh/'
      ? { access: 'e2e-access' }
      : path === '/api/auth/me/'
        ? { id: 1, role: 'candidate', email_verified: true, job_preferences_configured: true }
        : path === '/api/public/privacy/consent/'
          ? { consent: { necessary: true, preferences: false, analytics: false, marketing: false } }
          : path === '/api/public/site/settings/'
            ? { cv_builder_wysiwyg_enabled: true }
            : path === '/api/candidate/cvs/cv_1/'
              ? { public_id: 'cv_1', title: 'CV so khớp', template_public_id: 'tpl_1', template_renderer_key: rendererKey, template_capabilities: { layout: { section_drag: true, cross_region_drag: true, item_drag: true } } }
              : path === '/api/candidate/cvs/cv_1/draft/'
                ? { ...document, lock_version: 0, assets }
                : {}
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

function pageContents(pages) {
  return pages.map((pageBox) => ({
    fill: Math.max(0, ...[...pageBox.querySelectorAll('[data-cv-region]')].map((region) => (region.lastElementChild?.getBoundingClientRect().bottom ?? 0) - pageBox.getBoundingClientRect().top)) / pageBox.getBoundingClientRect().height,
    sections: [...pageBox.querySelectorAll('[data-section-id]')]
      .filter((element) => element.offsetHeight > 0 && !element.classList.contains('cv-unprinted-section'))
      .map((element) => element.dataset.sectionId),
    items: [...pageBox.querySelectorAll('[data-cv-item-id]')]
      .filter((element) => element.offsetHeight > 0)
      .map((element) => element.dataset.cvItemId),
    height: Math.round(pageBox.getBoundingClientRect().height / (pageBox.getBoundingClientRect().width / pageBox.offsetWidth)),
  }))
}

async function builderPages(page) {
  await page.waitForTimeout(400)
  return page.evaluate(`(${pageContents})([...document.querySelectorAll('[aria-label="CV A4 có thể chỉnh sửa"] [data-cv-page]')])`)
}

async function printPages(browser, rendererKey, document) {
  const printPage = await browser.newPage()
  await printPage.goto('/cv-print.html')
  await printPage.waitForFunction(() => typeof window.renderCvPrint === 'function')
  await printPage.evaluate((payload) => window.renderCvPrint(payload), { renderer_key: rendererKey, document, assets: { avatar_print: { url: AVATAR } } })
  const result = await printPage.evaluate(`(${pageContents})([...document.querySelectorAll('[data-cv-page]')])`)
  await printPage.close()
  return result
}

function withoutHeights(pages) {
  return pages.map(({ sections, items }) => ({ sections, items }))
}

function longDescriptions(document) {
  const long = structuredClone(document)
  const experience = long.content_json.sections.find((section) => section.section_key === 'experience')
  experience.items = experience.items.slice(0, 3).map((item) => ({
    ...item,
    description: { format: 'rich_text_v1', content: Array.from({ length: 9 }, (_, index) => ({ type: 'bullet', text: `Ý ${index + 1}: ${item.description.content[0].text}` })) },
  }))
  return long
}

for (const rendererKey of ['single_column_v1', 'sidebar_right_v1']) {
  test(`cv builder: ${rendererKey} breaks pages exactly like the PDF`, async ({ page, browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'page breaks do not depend on the viewport')
    const document = cvDocument(rendererKey)
    await mockEditorApi(page, rendererKey, document)
    await page.goto('/cv/cv_1/chinh-sua')
    await expect(page.getByLabel(`Xem trước CV ${rendererKey} trang 1`)).toBeVisible()

    const builder = await builderPages(page)
    const print = await printPages(browser, rendererKey, document)
    expect(print.length).toBeGreaterThan(1)
    expect(withoutHeights(builder)).toEqual(withoutHeights(print))
    for (const builderPage of builder) expect(Math.abs(builderPage.height - A4_HEIGHT_PX)).toBeLessThanOrEqual(1)
  })
}

test('cv builder: a larger font pushes content to the next page instead of clipping it', async ({ page, browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'page breaks do not depend on the viewport')
  const rendererKey = 'sidebar_right_v1'
  const document = cvDocument(rendererKey)
  await mockEditorApi(page, rendererKey, document)
  await page.goto('/cv/cv_1/chinh-sua')
  await expect(page.getByLabel(`Xem trước CV ${rendererKey} trang 1`)).toBeVisible()
  const before = await builderPages(page)

  const summary = page.getByRole('textbox', { name: 'Mô tả summary_item_1' })
  await summary.click()
  await page.keyboard.press('ControlOrMeta+a')
  const size = page.getByRole('toolbar', { name: 'Định dạng văn bản' }).getByRole('textbox', { name: 'Cỡ chữ' })
  await size.fill('24')
  await size.press('Enter')
  await page.locator('main').last().click({ position: { x: 5, y: 5 } })

  const after = await builderPages(page)
  const savedSummary = await summary.evaluate((element) => element.querySelector('span')?.style.fontSize)
  expect(savedSummary).toBe('24pt')
  const uniqueItems = (pages) => new Set(pages.flatMap((builderPage) => builderPage.items)).size
  expect(uniqueItems(after)).toBe(uniqueItems(before))
  const edited = structuredClone(document)
  edited.content_json.sections[3].items[0].description = { format: 'rich_text_v2', content: [{ type: 'paragraph', text: document.content_json.sections[3].items[0].description.content[0].text, runs: [{ text: document.content_json.sections[3].items[0].description.content[0].text, marks: { font_size_pt: 24 } }] }] }
  const print = await printPages(browser, rendererKey, edited)
  expect(withoutHeights(after)).toEqual(withoutHeights(print))
  for (const builderPage of after) expect(Math.abs(builderPage.height - A4_HEIGHT_PX)).toBeLessThanOrEqual(1)
})

test('cv builder: the preview dialog is wide enough for a whole A4 page', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop dialog width')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await mockEditorApi(page, 'sidebar_right_v1', cvDocument('sidebar_right_v1'))
  await page.goto('/cv/cv_1/chinh-sua')
  await expect(page.getByLabel('Xem trước CV sidebar_right_v1 trang 1').first()).toBeVisible()

  await page.getByRole('button', { name: 'Xem trước' }).click()
  const dialog = page.getByRole('dialog', { name: 'Xem trước CV' })
  await expect(dialog).toBeVisible()
  const fit = await dialog.evaluate((element) => {
    const pageBox = element.querySelector('[data-cv-page]').getBoundingClientRect()
    const box = element.getBoundingClientRect()
    return { inside: pageBox.left >= box.left && pageBox.right <= box.right, width: box.width }
  })
  expect(fit.inside).toBe(true)
  expect(fit.width).toBeGreaterThan(794)
})

test('cv builder: a long description continues on the next page instead of leaving the page half empty', async ({ page, browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'page breaks do not depend on the viewport')
  const rendererKey = 'single_column_v1'
  const document = longDescriptions(cvDocument(rendererKey))
  await mockEditorApi(page, rendererKey, document)
  await page.goto('/cv/cv_1/chinh-sua')
  await expect(page.getByLabel(`Xem trước CV ${rendererKey} trang 1`)).toBeVisible()

  const builder = await builderPages(page)
  const print = await printPages(browser, rendererKey, document)
  expect(withoutHeights(builder)).toEqual(withoutHeights(print))
  expect(builder[0].fill).toBeGreaterThan(0.9)
  const [lastOnFirstPage] = builder[0].items.slice(-1)
  expect(builder[1].items[0]).toBe(lastOnFirstPage)
  await expect(page.locator('[aria-label="CV A4 có thể chỉnh sửa"] [data-cv-page] [data-section-key="experience"] h3')).toHaveCount(1)
})
