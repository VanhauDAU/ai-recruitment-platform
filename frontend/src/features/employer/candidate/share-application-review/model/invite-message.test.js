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
  it('drafts a screening request for the profile', () => {
    expect(draftInviteMessage({ names: ['Mai', 'anh Minh'], candidateName: 'Nguyễn An', jobTitle: 'Kỹ sư Data' }))
      .toBe('Nhờ Mai và anh Minh xem giúp CV của Nguyễn An (Kỹ sư Data) và cho ý kiến sàng lọc qua phiếu đánh giá. Cảm ơn!')
  })

  it('names the round and its time, with fallbacks when nobody is chosen yet', () => {
    expect(draftInviteMessage({ round: 'Vòng 2', roundTime: '05/12/2026, 09:00' }))
      .toBe('Nhờ anh/chị đánh giá ứng viên cho Vòng 2 (05/12/2026, 09:00). Phiếu mở sau khi buổi phỏng vấn kết thúc. Cảm ơn!')
    expect(draftInviteMessage({ names: ['A', 'B', 'C', 'D'] })).toMatch(/^Nhờ mọi người /)
  })
})
