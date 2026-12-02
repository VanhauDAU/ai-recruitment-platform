import { describe, expect, it } from 'vitest'
import { itemMonths, linkifyText, safeHref } from './profile-links'

describe('linkifyText', () => {
  it('gắn link cho đường dẫn có giao thức, "www." và trang hồ sơ, bỏ dấu câu cuối', () => {
    expect(linkifyText('Mã nguồn github.com/an/shop, demo https://shop.vercel.app.')).toEqual([
      { type: 'text', value: 'Mã nguồn ' },
      { type: 'link', value: 'github.com/an/shop', href: 'https://github.com/an/shop', kind: 'github' },
      { type: 'text', value: ', demo ' },
      { type: 'link', value: 'https://shop.vercel.app', href: 'https://shop.vercel.app/', kind: 'website' },
      { type: 'text', value: '.' },
    ])
    expect(linkifyText('Hồ sơ www.linkedin.com/in/an')[1]).toMatchObject({ href: 'https://www.linkedin.com/in/an', kind: 'linkedin' })
  })

  it('để nguyên chữ thường, email và chữ đã che', () => {
    for (const text of ['Node.js và React', 'an@github.com/x', 'Mã nguồn: [liên kết]']) {
      expect(linkifyText(text)).toEqual([{ type: 'text', value: text }])
    }
  })

  it('chỉ nhận địa chỉ http/https', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('localhost')).toBeNull()
    expect(safeHref('www.an.dev')).toBe('https://www.an.dev/')
  })
})

describe('itemMonths', () => {
  const today = new Date(2026, 10, 18)

  it('đếm cả tháng đầu và tháng cuối, đến nay khi chưa có mốc cuối', () => {
    expect(itemMonths('2024-01', '2024-12', today)).toBe(12)
    expect(itemMonths('2026-03', null, today)).toBe(9)
  })

  it('không tính khi CV chỉ ghi năm hoặc mốc ngược', () => {
    expect(itemMonths('2019', '2023', today)).toBeNull()
    expect(itemMonths('2024-05', '2024-01', today)).toBeNull()
  })
})
