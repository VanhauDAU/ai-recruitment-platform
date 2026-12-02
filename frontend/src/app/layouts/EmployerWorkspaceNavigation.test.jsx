import { describe, expect, it } from 'vitest'
import { CV_MANAGEMENT_MENU_KEY, employerNavItems, employerSelectedMenuKey } from './EmployerWorkspaceNavigation'

const rows = (items) => items.filter((item) => item.type !== 'divider')

describe('EmployerWorkspaceNavigation', () => {
  it('lists only working pages, with the CV tools folded into one group', () => {
    const items = employerNavItems()
    expect(rows(items).map((item) => item.label)).toEqual([
      'Bảng tin', 'Chiến dịch tuyển dụng', 'Tin tuyển dụng', 'Trang công ty', 'Quản lý CV',
      'Thông báo hệ thống', 'Lịch sử hoạt động', 'Cài đặt tài khoản',
    ])
    const cv = items.find((item) => item.key === CV_MANAGEMENT_MENU_KEY)
    expect(cv.children.map((item) => item.label))
      .toEqual(['CV ứng tuyển', 'Lịch phỏng vấn', 'Tìm CV', 'Kho ứng viên tiềm năng', 'Danh sách đen'])
    expect(items.some((item) => item.children && item.key !== CV_MANAGEMENT_MENU_KEY)).toBe(false)
  })

  it('counts unread CVs on the inbox and marks the group', () => {
    const cv = employerNavItems({ unreadApplications: 3 }).find((item) => item.key === CV_MANAGEMENT_MENU_KEY)
    expect(cv.children[0]).toMatchObject({ count: 3, countLabel: '3 CV mới chưa xem' })
    expect(cv).toMatchObject({ dot: true, dotLabel: 'Có CV mới chưa xem' })
    expect(employerNavItems().find((item) => item.key === CV_MANAGEMENT_MENU_KEY).dot).toBe(false)
  })

  it('lights a section on its detail pages', () => {
    expect(employerSelectedMenuKey('/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua')).toBe('/tuyendung/app/tin-tuyen-dung')
    expect(employerSelectedMenuKey('/tuyendung/app/chien-dich/cp_1')).toBe('/tuyendung/app/chien-dich')
    expect(employerSelectedMenuKey('/tuyendung/app/cai-dat/password')).toBe('/tuyendung/app/cai-dat/thong-tin-tai-khoan')
  })
})
