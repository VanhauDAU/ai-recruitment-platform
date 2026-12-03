import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

// Trang "Lưu CV thành công" hiện thẳng bản CV vừa lưu (không chụp ảnh html-to-image,
// vốn tải lại ~100 font cho mỗi trang) và lật được từng trang.

const paragraph = (text) => ({ format: 'rich_text_v1', content: [{ type: 'paragraph', text }] })
const experience = Array.from({ length: 10 }, (_, i) => ({ item_id: `e${i}`, role: `Kỹ sư phần mềm ${i + 1}`, company: 'Công ty TNHH Công nghệ ABC', start_date: '2015-01', end_date: '2016-01', description: paragraph('Thiết kế và vận hành dịch vụ backend, phối hợp với nhóm sản phẩm để giao tính năng đúng hạn, viết kiểm thử tự động và đo lường hiệu quả sau khi phát hành.') }))
const version = {
  public_id: 'cvv_1', schema_version: 1, template_renderer_key: 'sidebar_right_v1', assets: {},
  content_json: { schema_version: 1, locale: 'vi-VN', custom_fields: {}, personal_info: { full_name: 'Nguyễn An', headline: 'Kỹ sư Backend', email: 'an@example.com', phone: '0909', address: 'Hà Nội', links: [] },
    sections: [
      { instance_id: 'nameplate_1', section_key: 'nameplate', title: 'Danh thiếp', enabled: true, items: [] },
      { instance_id: 'summary_1', section_key: 'summary', title: 'Mục tiêu', enabled: true, items: [{ item_id: 's1', value: '', description: paragraph('Kỹ sư backend nhiều năm kinh nghiệm.') }] },
      { instance_id: 'experience_1', section_key: 'experience', title: 'Kinh nghiệm', enabled: true, items: experience },
      { instance_id: 'skills_1', section_key: 'skills', title: 'Kỹ năng', enabled: true, items: [{ item_id: 'k1', name: 'Python', level: 4 }] },
    ] },
  layout_json: { schema_version: 1, page: { size: 'A4', margin_mm: 12 }, regions: [{ id: 'main', row: 0, width_percent: 65, section_instance_ids: ['nameplate_1', 'summary_1', 'experience_1'] }, { id: 'sidebar', row: 0, width_percent: 35, section_instance_ids: ['skills_1'] }], hidden_section_instance_ids: [] },
  style_json: { schema_version: 1, theme_color: '#0E7490', font_family: 'Roboto', font_scale: 1, line_height: 1.4, background_asset_id: null, section_overrides: {} },
}

test('trang lưu CV hiện ngay bản xem trước nhiều trang và lật trang', async ({ page }) => {
  await page.route(API_ROUTE, async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = path === '/api/auth/refresh/' ? { access: 'e2e' }
      : path === '/api/auth/me/' ? { id: 1, role: 'candidate', email_verified: true, job_preferences_configured: true }
        : path === '/api/candidate/cvs/cv_1/' ? { public_id: 'cv_1', title: 'CV của Nguyễn An', latest_version_public_id: 'cvv_1' }
          : path === '/api/candidate/cvs/cv_1/versions/cvv_1/' ? version
            : path.includes('recommend') ? { results: [], related_positions: [], focus_keyword: '' }
              : {}
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/cv/cv_1/da-luu?type=create')
  const preview = page.getByRole('img', { name: /xem trước/i })
  await expect(preview).toBeVisible()
  await expect(page.getByText('Đang tạo ảnh từ phiên bản CV vừa lưu…')).toHaveCount(0)
  await expect(page.getByText('Trang 1/2')).toBeVisible()
  await expect(preview).toContainText('Kỹ sư phần mềm 1')
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.getByText('Trang 2/2')).toBeVisible()
  // Khung chỉ hiện một trang: mục cuối (ở trang 2) nằm trong khung sau khi lật.
  const frame = await preview.boundingBox()
  const last = await preview.getByText('Kỹ sư phần mềm 10').boundingBox()
  expect(last.y).toBeGreaterThan(frame.y)
  expect(last.y).toBeLessThan(frame.y + frame.height)
})
