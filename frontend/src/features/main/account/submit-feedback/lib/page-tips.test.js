import { afterEach, describe, expect, it } from 'vitest'
import { markTipShown, pageTipFor, tipShownThisSession } from './page-tips'

describe('page-tips', () => {
  afterEach(() => window.sessionStorage.clear())

  it.each([
    ['/viec-lam', 'jobs'],
    ['/viec-lam/tai/ha-noi', 'jobs'],
    ['/viec-lam/lap-trinh-vien-react-123', 'job_detail'],
    ['/jobs/react-dev', 'job_detail'],
    ['/brand/fpt/tuyen-dung/tester-9', 'job_detail'],
    ['/viec-lam-gan-ban', 'nearby'],
    ['/mau-cv/chi-tiet/tre-trung', 'cv_templates'],
    ['/tai-cv-len', 'upload_cv'],
    ['/so-sanh-viec-lam', 'compare'],
    ['/blog/cach-viet-cv', 'blog'],
    ['/tro-giup/tai-khoan', 'help'],
    ['/tai-khoan/viec-lam-da-ung-tuyen', 'account'],
    ['/cong-ty/fpt-software', 'company'],
  ])('%s → %s', (pathname, kind) => {
    expect(pageTipFor(pathname)?.kind).toBe(kind)
  })

  it('trang không có gợi ý riêng thì trả null; trang trợ giúp mở form góp ý', () => {
    expect(pageTipFor('/tuyen-dung/chien-dich-mua-he')).toBeNull()
    expect(pageTipFor('/chinh-sach-cookie')).toBeNull()
    expect(pageTipFor('/tro-giup')).toMatchObject({ feedback: true, text: expect.stringContaining('hỏi trực tiếp') })
    expect(pageTipFor('/viec-lam')).toMatchObject({ feedback: false, text: expect.stringContaining('bộ lọc') })
  })

  it('nhớ loại trang đã nói trong phiên', () => {
    expect(tipShownThisSession('jobs')).toBe(false)
    markTipShown('jobs')
    markTipShown('jobs')
    expect(tipShownThisSession('jobs')).toBe(true)
    expect(JSON.parse(window.sessionStorage.getItem('procv_feedback_mascot_tips'))).toEqual(['jobs'])
  })
})
