import { describe, expect, it, vi } from 'vitest'
import { postingQuotaNotice } from './posting-quota'

vi.mock('@/entities/account/employer-profile', () => ({
  employerReadinessAction: (action) => ({ label: `Mở ${action}`, to: `/fix/${action}` }),
}))

describe('postingQuotaNotice', () => {
  it('describes the unlocked, free and blocked quota states', () => {
    expect(postingQuotaNotice({ job_postable: true, verified_job_quota_eligible: true, publish_remain: 97, publish_limit: 100 }))
      .toMatchObject({ state: 'eligible', tone: 'success', description: 'Còn 97/100 lượt đăng tin · Tài khoản xác thực Cấp 3.' })
    expect(postingQuotaNotice({ job_postable: true, publish_remain: 2, publish_limit: 3 }))
      .toMatchObject({ state: 'free', tone: 'info', description: 'Còn 2/3 lượt miễn phí. Hoàn tất xác thực Cấp 3 để mở hạn mức mở rộng.' })
    expect(postingQuotaNotice({ job_postable: false, block_reason: 'Bạn đã dùng hết quota đăng tin' }))
      .toMatchObject({ state: 'blocked', tone: 'warning', title: 'Bạn đã dùng hết quota đăng tin' })
  })

  it('lists each publish blocker with the action that fixes it', () => {
    const notice = postingQuotaNotice({ job_postable: false, publish_blockers: [{ code: 'verification_required', label: 'Chưa xác thực' }] })
    expect(notice.links).toEqual([{ key: 'verification_required', text: 'Chưa xác thực', label: 'Mở open_verification', to: '/fix/open_verification' }])
  })
})
