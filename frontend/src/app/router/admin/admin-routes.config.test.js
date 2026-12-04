import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ADMIN_PAGE_BY_KEY } from '../lazy/admin.pages.js'
import { ADMIN_NAVIGATION } from './admin-navigation.config'
import { flattenAdminNavigation } from './admin-navigation'
import { ADMIN_ROUTES } from './admin-routes.config'

describe('ADMIN_ROUTES contract', () => {
  it('keeps the lazy registry and route config in sync both ways', () => {
    // Nhiều route có thể dùng chung một page (vd. các mục của Bảo mật & dữ liệu).
    expect([...new Set(ADMIN_ROUTES.map((route) => route.lazyKey))].sort()).toEqual(
      Object.keys(ADMIN_PAGE_BY_KEY).sort(),
    )
  })

  it('keeps stable unique route ids and valid navigation references', () => {
    const routeIds = ADMIN_ROUTES.map((route) => route.id)
    expect(new Set(routeIds).size).toBe(routeIds.length)
    const referencedIds = flattenAdminNavigation(ADMIN_NAVIGATION)
      .map((item) => item.routeRef)
      .filter(Boolean)
    referencedIds.forEach((routeRef) => {
      expect(routeIds).toContain(routeRef)
    })
  })

  it('keeps email operations and site settings as the only superuser-only routes; security sections gate inside the page', () => {
    expect(ADMIN_ROUTES.filter((route) => route.requireSuperuser).map((route) => route.segment))
      .toEqual(['/email', '/cau-hinh'])
  })

  it('stays import-free for direct Playwright consumption', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/app/router/admin/admin-routes.config.js'),
      'utf8',
    )
    expect(source).not.toMatch(/^\s*import\s/m)
  })
})
