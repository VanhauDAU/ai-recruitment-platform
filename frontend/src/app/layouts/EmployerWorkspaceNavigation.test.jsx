import { describe, expect, it } from 'vitest'
import { employerNavItems, employerSelectedMenuKey } from './EmployerWorkspaceNavigation'

const labels = (items) => items
  .filter((item) => item.type !== 'divider')
  .map((item) => (item.children ? [item.label, labels(item.children)] : item.label))

describe('EmployerWorkspaceNavigation', () => {
  it('keeps daily pages visible, folds only CV and sourcing pages, and lists account pages flat', () => {
    expect(labels(employerNavItems())).toEqual([
      'Bảng tin', 'Chiến dịch tuyển dụng', 'Tin tuyển dụng',
      ['Quản lý CV', ['Quản lý yêu cầu kết nối CV']],
      'Lịch phỏng vấn',
      ['Nguồn ứng viên', ['Tìm CV', 'Kho ứng viên tiềm năng', 'Danh sách đen']],
      'Trang công ty', 'Thông báo hệ thống', 'Lịch sử hoạt động', 'Cài đặt tài khoản',
    ])
  })

  it('opens the CV list from its group header and account settings from its own item', () => {
    const items = employerNavItems({ unreadApplications: 3 })
    expect(items.find((item) => item.key === 'cv')).toMatchObject({
      to: '/tuyendung/app/ho-so-ung-tuyen', count: 3, countTone: 'brand', countLabel: '3 CV mới chưa xem',
    })
    expect(items.find((item) => item.label === 'Cài đặt tài khoản')).toMatchObject({ to: '/tuyendung/app/cai-dat/thong-tin-tai-khoan' })
  })

  it('lights a section on its detail pages', () => {
    expect(employerSelectedMenuKey('/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua')).toBe('/tuyendung/app/tin-tuyen-dung')
    expect(employerSelectedMenuKey('/tuyendung/app/chien-dich/cp_1')).toBe('/tuyendung/app/chien-dich')
    expect(employerSelectedMenuKey('/tuyendung/app/cai-dat/password')).toBe('/tuyendung/app/cai-dat/thong-tin-tai-khoan')
    expect(employerSelectedMenuKey('/tuyendung/app/yeu-cau-ket-noi-cv')).toBe('/tuyendung/app/yeu-cau-ket-noi-cv')
  })
})
