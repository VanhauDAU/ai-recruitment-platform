import { describe, expect, it } from 'vitest'
import { employerNavItems, employerSelectedMenuKey } from './EmployerWorkspaceNavigation'

const labels = (items) => items.map((item) => (item.items ? [item.label, labels(item.items)] : item.label))

describe('EmployerWorkspaceNavigation', () => {
  it('lists only working pages in flat groups by task', () => {
    expect(labels(employerNavItems())).toEqual([
      'Bảng tin',
      ['Tuyển dụng', ['Chiến dịch tuyển dụng', 'Tin tuyển dụng', 'CV ứng tuyển', 'Lịch phỏng vấn']],
      ['Nguồn ứng viên', ['Tìm CV', 'Kho ứng viên tiềm năng', 'Danh sách đen']],
      ['Công ty & tài khoản', ['Trang công ty', 'Thông báo hệ thống', 'Lịch sử hoạt động', 'Cài đặt tài khoản']],
    ])
  })

  it('counts unread CVs on the inbox', () => {
    const recruiting = employerNavItems({ unreadApplications: 3 }).find((item) => item.key === 'recruiting')
    expect(recruiting.items[2]).toMatchObject({ label: 'CV ứng tuyển', count: 3, countLabel: '3 CV mới chưa xem' })
  })

  it('lights a section on its detail pages', () => {
    expect(employerSelectedMenuKey('/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua')).toBe('/tuyendung/app/tin-tuyen-dung')
    expect(employerSelectedMenuKey('/tuyendung/app/chien-dich/cp_1')).toBe('/tuyendung/app/chien-dich')
    expect(employerSelectedMenuKey('/tuyendung/app/cai-dat/password')).toBe('/tuyendung/app/cai-dat/thong-tin-tai-khoan')
  })
})
