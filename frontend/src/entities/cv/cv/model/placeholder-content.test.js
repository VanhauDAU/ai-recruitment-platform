import { describe, expect, it } from 'vitest'
import { withPlaceholderContent } from './placeholder-content'

const blank = (locale = 'vi-VN') => ({
  content_json: {
    locale,
    personal_info: { full_name: '', headline: '', email: '', phone: '', address: 'Hà Nội', avatar_asset_id: null },
    sections: [
      { section_key: 'summary', items: [{ item_id: 's1', value: '' }] },
      { section_key: 'experience', items: [{ item_id: 'e1', role: '', company: '', start_date: null, description: { format: 'rich_text_v1', content: [] } }] },
      { section_key: 'skills', items: [{ item_id: 'k1', name: '', level: '' }] },
    ],
  },
  layout_json: {},
})

describe('withPlaceholderContent', () => {
  it('fills empty fields with the field hints and keeps real values', () => {
    const { content_json: content } = withPlaceholderContent(blank())
    expect(content.personal_info).toMatchObject({ full_name: 'Họ và tên', headline: 'Chức danh mong muốn', address: 'Hà Nội' })
    const [summary, experience, skills] = content.sections
    expect(summary.items[0].value).toBe('Mục tiêu nghề nghiệp của bạn, gồm mục tiêu ngắn hạn và dài hạn')
    expect(experience.items[0]).toMatchObject({ item_id: 'e1', role: 'Vị trí công việc', company: 'Công ty', start_date: null })
    expect(experience.items[0].description.content[0].text).toBe('Mô tả kinh nghiệm làm việc của bạn')
    expect(skills.items[0]).toMatchObject({ name: 'Kỹ năng', level: '' })
  })

  it('uses the CV language', () => {
    expect(withPlaceholderContent(blank('en-US')).content_json.personal_info.full_name).toBe('Full name')
  })
})
