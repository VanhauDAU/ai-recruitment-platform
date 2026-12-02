import dayjs from '@/shared/lib/dayjs'
import { describe, expect, it } from 'vitest'
import {
  deadlineBounds,
  employerJobApplicationsPath,
  employerJobPath,
  formatApplyRate,
  jobDeadlineMeta,
  jobHiddenReason,
  publicJobUrl,
} from './employer-job-presentation'

const NOW = dayjs('2026-11-15T10:00:00')

describe('employer job presentation', () => {
  it('describes the deadline of every lifecycle state', () => {
    expect(jobDeadlineMeta({ status: 'draft', deadline: null }, NOW)).toMatchObject({ date: null, hint: 'Chưa đăng tin', tone: 'muted' })
    expect(jobDeadlineMeta({ status: 'closed', deadline: '2026-10-30' }, NOW)).toMatchObject({ date: '30/10/2026', hint: 'Đã ngừng tuyển' })
    expect(jobDeadlineMeta({ status: 'active', is_expired: true, deadline: '2026-11-05' }, NOW)).toMatchObject({ hint: 'Đã hết hạn', tone: 'warning' })
    expect(jobDeadlineMeta({ status: 'active', deadline: null }, NOW).hint).toBe('Không giới hạn')
  })

  it('counts down an open job, escalates the tone and reports elapsed time', () => {
    const job = { status: 'active', first_approved_at: '2026-11-05T02:00:00Z', deadline: '2026-11-25' }
    expect(jobDeadlineMeta(job, NOW)).toMatchObject({ hint: 'Còn 10 ngày', progress: 50, tone: 'neutral' })
    expect(jobDeadlineMeta({ ...job, deadline: '2026-11-20' }, NOW).tone).toBe('warning')
    expect(jobDeadlineMeta({ ...job, deadline: '2026-11-18' }, NOW).tone).toBe('danger')
    expect(jobDeadlineMeta({ ...job, deadline: '2026-11-15' }, NOW).hint).toBe('Hết hạn hôm nay')
  })

  it('counts down to the end of the display window when it comes before the deadline', () => {
    const job = { status: 'active', deadline: null, closes_on: '2026-11-20' }
    expect(jobDeadlineMeta(job, NOW)).toMatchObject({ date: '20/11/2026', hint: 'Còn 5 ngày', windowEnds: true })
    expect(jobDeadlineMeta({ ...job, deadline: '2026-11-20' }, NOW).windowEnds).toBe(false)
  })

  it('formats the apply rate only when the job has views and applicants', () => {
    expect(formatApplyRate(3, 128)).toBe('2,3%')
    expect(formatApplyRate(0, 128)).toBeNull()
    expect(formatApplyRate(3, 0)).toBeNull()
    expect(formatApplyRate(5, 2)).toBe('100%')
  })

  it('builds workspace links for a job and its applications', () => {
    expect(employerJobPath('jb_1', '/chinh-sua')).toBe('/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua')
    expect(employerJobApplicationsPath({ public_id: 'jb_1' }, { scope: 'unread' }))
      .toBe('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&scope=unread')
    expect(employerJobApplicationsPath({ public_id: 'jb_1' }, { applicationId: 'app_1' }))
      .toBe('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&application=app_1')
  })

  it('names why a hidden job is off the public site', () => {
    expect(jobHiddenReason({ effective_state: 'hidden', visibility_issues: [{ label: 'Chưa xác thực' }] })).toBe('Chưa xác thực')
    expect(jobHiddenReason({ effective_state: 'hidden', visibility_hold: { label: 'Tạm ẩn' } })).toBe('Tạm ẩn')
    expect(jobHiddenReason({ effective_state: 'active', visibility_hold: { label: 'Tạm ẩn' } })).toBeNull()
  })

  it('links the public page only while candidates can see the job', () => {
    expect(publicJobUrl({ effective_state: 'active', slug: 'ky-su' })).toBe('/viec-lam/ky-su')
    expect(publicJobUrl({ effective_state: 'expired', slug: 'ky-su' })).toBeNull()
    expect(publicJobUrl({ effective_state: 'hidden', slug: 'ky-su' })).toBeNull()
  })

  it('bounds an extension by the current deadline, public lifetime and visibility end', () => {
    const policy = { max_deadline_days: 90, max_public_lifetime_days: 60 }
    const today = dayjs('2026-11-15')
    const job = { deadline: '2026-11-10', first_approved_at: '2026-10-01T00:00:00Z' }
    expect(deadlineBounds(job, 'extend', policy, today)).toEqual({ earliest: '2026-11-10', latest: '2026-11-30' })
    expect(deadlineBounds(job, 'reopen', policy, today)).toEqual({ earliest: '2026-11-15', latest: '2027-02-13' })
    expect(deadlineBounds({ ...job, visibility_ends_at: '2026-11-20T00:00:00Z' }, 'reopen', policy, today).latest).toBe('2026-11-20')
  })
})
