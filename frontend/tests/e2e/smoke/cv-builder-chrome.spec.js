import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

// Khung builder cao đúng phần dưới header website. Bảng công cụ từng cao hơn khung
// ~50px; focus vào phần đáy bị cắt làm trình duyệt cuộn ngầm khung (overflow hidden),
// đẩy thanh "Lưu CV" khuất sau header.
const doc = {
  schema_version: 1,
  content_json: {
    schema_version: 1, locale: 'vi-VN', custom_fields: {},
    personal_info: { full_name: 'Nguyễn An', headline: '', email: 'an@example.com', phone: '0909123456', address: 'Hà Nội', links: [] },
    sections: [{ instance_id: 'summary_1', section_key: 'summary', title: 'Mục tiêu', enabled: true, items: [{ item_id: 'summary_item_1', value: '' }] }],
  },
  layout_json: { schema_version: 1, page: { size: 'A4', margin_mm: 12 }, regions: [{ id: 'main', row: 0, width_percent: 100, section_instance_ids: ['summary_1'] }], hidden_section_instance_ids: [] },
  style_json: { schema_version: 1, theme_color: '#0E7490', font_family: 'Roboto', font_scale: 1, line_height: 1.4, background_asset_id: null, section_overrides: {} },
}

test('thanh Lưu CV không bị header che khi thao tác ở đáy bảng Thêm mục', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 })
  await page.route(API_ROUTE, async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = path === '/api/auth/refresh/' ? { access: 'e2e-access' }
      : path === '/api/auth/me/' ? { id: 1, role: 'candidate', email_verified: true, job_preferences_configured: true }
        : path === '/api/public/site/settings/' ? { cv_builder_wysiwyg_enabled: true }
          : path === '/api/candidate/cvs/cv_1/' ? { public_id: 'cv_1', title: 'CV chưa đặt tên', template_public_id: 'tpl_1', template_renderer_key: 'single_column_v1', template_capabilities: { layout: { section_drag: true } } }
            : path === '/api/candidate/cvs/cv_1/draft/' ? { ...doc, lock_version: 0, assets: {} }
              : {}
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/cv/cv_1/chinh-sua')
  const saveBar = page.locator('header[aria-label="Thanh hành động CV"]')
  await expect(saveBar.getByRole('button', { name: 'Lưu CV' })).toBeVisible()
  const { y: barTop } = await saveBar.boundingBox()

  await page.getByRole('navigation', { name: 'Công cụ CV' }).getByRole('button', { name: 'Thêm mục' }).click()
  const panel = page.getByRole('complementary')
  // Bảng nằm gọn trong khung, không tràn xuống dưới mép màn hình.
  expect((await panel.boundingBox()).y + (await panel.boundingBox()).height).toBeLessThanOrEqual(760)
  await panel.hover()
  await page.mouse.wheel(0, 3000)
  await panel.getByRole('textbox').last().click()
  await page.keyboard.type('Mục riêng')

  expect((await saveBar.boundingBox()).y).toBe(barTop)

  await saveBar.getByRole('button', { name: 'Lưu CV' }).click()
  const dialog = page.getByRole('dialog', { name: 'Đặt tên cho CV của bạn' })
  await expect(dialog.getByRole('textbox', { name: 'Tên CV của bạn' })).toHaveValue('CV của Nguyễn An')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
})
