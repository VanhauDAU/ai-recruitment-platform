import { describe, expect, it } from 'vitest'
import { employerNavItems, employerSelectedMenuKey } from './EmployerWorkspaceNavigation'

const labels = (items) => items
  .filter((item) => item.type !== 'divider')
  .map((item) => (item.children ? [item.label, labels(item.children)] : item.label))

describe('EmployerWorkspaceNavigation', () => {
  it('keeps daily pages visible and folds sourcing and account pages into groups', () => {
    expect(labels(employerNavItems())).toEqual([
      'Bảng tin', 'Chiến dịch tuyển dụng', 'Tin tuyển dụng', 'CV ứng tuyển', 'Lịch phỏng vấn',
      ['Nguồn ứng viên', ['Tìm CV', 'Kho ứng viên tiềm năng', 'Danh sách đen']],
      'Trang công ty',
      ['Tài khoản', ['Thông báo hệ thống', 'Lịch sử hoạt động', 'Cài đặt tài khoản']],
    ])
  })

  it('counts unread CVs on the inbox', () => {
    const inbox = employerNavItems({ unreadApplications: 3 }).find((item) => item.label === 'CV ứng tuyển')
    expect(inbox).toMatchObject({ label: 'CV ứng tuyển', count: 3, countLabel: '3 CV mới chưa xem' })
  })

  it('lights a section on its detail pages', () => {
    expect(employerSelectedMenuKey('/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua')).toBe('/tuyendung/app/tin-tuyen-dung')
    expect(employerSelectedMenuKey('/tuyendung/app/chien-dich/cp_1')).toBe('/tuyendung/app/chien-dich')
    expect(employerSelectedMenuKey('/tuyendung/app/cai-dat/password')).toBe('/tuyendung/app/cai-dat/thong-tin-tai-khoan')
  })
})
