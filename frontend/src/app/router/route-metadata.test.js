import { describe, expect, it } from 'vitest'
import { canonicalPathForRoute, isIndexableRoute, resolveRouteMetadata } from './route-metadata'

const settings = {
  seo_default_title: 'ProCV - Việc làm & Tạo CV cùng AI',
  seo_default_description: 'Mô tả mặc định',
  seo_og_image: '',
  seo_robots_index: true,
  seo_google_site_verification: '',
  knowledgebase_public_enabled: true,
  knowledgebase_search_index_enabled: false,
}

describe('route metadata', () => {
  it('collapses legacy and brand job URLs onto one canonical path', () => {
    expect(canonicalPathForRoute('/jobs/backend-jb-1')).toBe('/viec-lam/backend-jb-1')
    expect(canonicalPathForRoute('/brand/acme/tuyen-dung/backend-jb-1'))
      .toBe('/viec-lam/backend-jb-1')
    expect(canonicalPathForRoute('/cv-templates/modern')).toBe('/mau-cv/chi-tiet/modern')
    expect(canonicalPathForRoute('/cong-ty/tim-kiem')).toBe('/cong-ty')
  })

  it('indexes public content and noindexes account/workspace routes', () => {
    expect(isIndexableRoute('/cong-ty', 'main')).toBe(true)
    expect(isIndexableRoute('/cong-ty/tim-kiem', 'main')).toBe(false)
    expect(isIndexableRoute('/cong-ty/fpt-software', 'main')).toBe(true)
    expect(isIndexableRoute('/cong-ty/fpt-software/khac', 'main')).toBe(false)
    expect(isIndexableRoute('/blog/huong-dan', 'main')).toBe(true)
    expect(isIndexableRoute('/tai-khoan/thong-tin', 'main')).toBe(false)
    expect(isIndexableRoute('/tai-khoan/cong-ty-dang-theo-doi', 'main')).toBe(false)
    expect(isIndexableRoute('/quan-tri/tong-quan', 'admin')).toBe(false)

    expect(resolveRouteMetadata({ pathname: '/blog', portal: 'main', settings }).robots)
      .toBe('index, follow')
    expect(resolveRouteMetadata({ pathname: '/dang-nhap', portal: 'main', settings }).robots)
      .toBe('noindex, nofollow')
    expect(resolveRouteMetadata({ pathname: '/tro-giup', portal: 'main', settings }).robots)
      .toBe('noindex, nofollow')
    expect(resolveRouteMetadata({ pathname: '/so-sanh-viec-lam', portal: 'main', settings }).robots)
      .toBe('noindex, nofollow')
    expect(resolveRouteMetadata({ pathname: '/tai-khoan/cong-ty-dang-theo-doi', portal: 'main', settings }))
      .toEqual(expect.objectContaining({ title: 'Công ty đang theo dõi', robots: 'noindex, nofollow' }))
    expect(isIndexableRoute('/so-sanh-viec-lam', 'main')).toBe(false)
  })

  it('publishes company-directory metadata with a stable canonical URL', () => {
    expect(canonicalPathForRoute('/cong-ty/')).toBe('/cong-ty')
    expect(resolveRouteMetadata({ pathname: '/cong-ty', portal: 'main', settings }))
      .toEqual(expect.objectContaining({
        title: 'Danh sách công ty đang tuyển dụng',
        description: 'Khám phá danh sách công ty, tìm hiểu doanh nghiệp và các cơ hội việc làm đang tuyển dụng.',
        canonicalPath: '/cong-ty',
        robots: 'index, follow',
      }))

    expect(resolveRouteMetadata({
      pathname: '/cong-ty/tim-kiem',
      portal: 'main',
      settings,
    })).toEqual(expect.objectContaining({
      title: 'Tìm kiếm công ty',
      description: 'Tìm kiếm công ty theo tên và khám phá các vị trí đang tuyển dụng.',
      canonicalPath: '/cong-ty',
      robots: 'noindex, nofollow',
    }))
  })

  it('indexes the privacy policy and publishes its own metadata', () => {
    expect(resolveRouteMetadata({ pathname: '/chinh-sach-bao-mat', portal: 'main', settings }))
      .toMatchObject({
        title: 'Chính sách bảo mật',
        description: expect.stringContaining('Google Meet'),
        canonicalPath: '/chinh-sach-bao-mat',
        robots: 'index, follow',
      })
  })

  it('gives the company page a real title and its own canonical before data arrives', () => {
    expect(canonicalPathForRoute('/cong-ty/fpt-software/')).toBe('/cong-ty/fpt-software')
    expect(resolveRouteMetadata({ pathname: '/cong-ty/fpt-software', portal: 'main', settings }))
      .toEqual(expect.objectContaining({
        title: 'Hồ sơ công ty',
        canonicalPath: '/cong-ty/fpt-software',
        robots: 'index, follow',
      }))
    expect(resolveRouteMetadata({ pathname: '/cong-ty/fpt-software/khac', portal: 'main', settings }))
      .toEqual(expect.objectContaining({ title: 'Trang không tồn tại', robots: 'noindex, nofollow' }))
  })

  it('uses the configured homepage description and falls back to the logo for sharing', () => {
    const metadata = resolveRouteMetadata({
      pathname: '/',
      portal: 'main',
      settings: { ...settings, brand_logo_url: 'https://cdn.test/logo.webp' },
    })

    expect(metadata.description).toBe('Mô tả mặc định')
    expect(metadata.imageUrl).toBe('https://cdn.test/logo.webp')
  })

  it('honors the global indexing kill switch', () => {
    expect(resolveRouteMetadata({
      pathname: '/viec-lam',
      portal: 'main',
      settings: { ...settings, seo_robots_index: false },
    }).robots).toBe('noindex, nofollow')
  })

  it('indexes Help Center only after both backend rollout capabilities are enabled', () => {
    expect(resolveRouteMetadata({
      pathname: '/tro-giup/cv-va-mau-cv',
      portal: 'main',
      settings,
    }).robots).toBe('noindex, nofollow')
    expect(resolveRouteMetadata({
      pathname: '/tro-giup/cv-va-mau-cv',
      portal: 'main',
      settings: { ...settings, knowledgebase_search_index_enabled: true },
    }).robots).toBe('index, follow')
  })
})
