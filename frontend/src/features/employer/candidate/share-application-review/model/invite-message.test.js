import { describe, expect, it } from 'vitest'
import { addressName, draftInviteMessage } from './invite-message'

describe('addressName', () => {
  it('calls colleagues by their given name and keeps how an outsider was addressed', () => {
    expect(addressName('Nguyễn Thị Mai', { colleague: true })).toBe('Mai')
    expect(addressName('Anh Minh — Trưởng phòng kỹ thuật')).toBe('anh Minh')
    expect(addressName('Lê Ngọc Anh')).toBe('Lê Ngọc Anh')
    expect(addressName('')).toBe('')
  })
})

describe('draftInviteMessage', () => {
  it('drafts a screening request for the profile, by name for one person', () => {
    expect(draftInviteMessage({ names: ['anh Minh'], candidateName: 'Nguyễn An', jobTitle: 'Kỹ sư Data' }))
      .toBe('Nhờ anh Minh xem giúp CV của Nguyễn An (Kỹ sư Data) và cho ý kiến sàng lọc qua phiếu đánh giá. Cảm ơn!')
  })

  it('does not list the whole group: each person reads it in their own email', () => {
    expect(draftInviteMessage({ names: ['anh Thái', 'anh Long', 'anh Minh'], candidateName: 'Minh' }))
      .toBe('Nhờ anh/chị xem giúp CV của Minh và cho ý kiến sàng lọc qua phiếu đánh giá. Cảm ơn!')
  })

  it('names the round and its time, with fallbacks when nobody is chosen yet', () => {
    expect(draftInviteMessage({ round: 'Vòng 2', roundTime: '05/12/2026, 09:00' }))
      .toBe('Nhờ anh/chị đánh giá ứng viên cho Vòng 2 (05/12/2026, 09:00). Phiếu mở từ lúc buổi phỏng vấn bắt đầu. Cảm ơn!')
  })
})
