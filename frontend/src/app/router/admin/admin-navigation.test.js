import { describe, expect, it } from 'vitest'
import { createAdminAccess } from '@/entities/account/admin-access'
import { QUEUE_CONFIG } from '@/entities/dashboard/admin-dashboard'
import { ADMIN_NAVIGATION, QUEUES_OUTSIDE_QUEUE_GROUP } from './admin-navigation.config'
import {
  buildAdminNavigation,
  findActiveAdminNavigation,
  flattenAdminNavigation,
  searchAdminDestinations,
} from './admin-navigation'
import { ADMIN_ROUTES } from './admin-routes.config'

function tree(isSuperuser = false) {
  const access = createAdminAccess({ role: 'admin', admin_access: { is_superuser: isSuperuser } })
  return buildAdminNavigation(ADMIN_NAVIGATION, ADMIN_ROUTES, access)
}

const leaves = (nodes) => flattenAdminNavigation(nodes)
const leafKeys = (nodes) => leaves(nodes).map((leaf) => leaf.key)
const SUPERUSER_ONLY = ['all-accounts', 'settings']
const active = (pathname, search = '', nodes = tree(true)) => (
  findActiveAdminNavigation(nodes, pathname, search)?.key
)

describe('admin navigation tree', () => {
  it('is at most two levels deep and lists every destination once', () => {
    ADMIN_NAVIGATION.forEach((node) => {
      node.children?.forEach((child) => expect(child.children).toBeUndefined())
    })
    const hrefs = leaves(tree(true)).map((leaf) => leaf.href)
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })

  it('keeps superuser-only areas, including system settings, from a regular admin', () => {
    const regular = tree()
    SUPERUSER_ONLY.forEach((key) => expect(leafKeys(regular)).not.toContain(key))
    expect(regular.find((node) => node.key === 'settings')).toBeUndefined()
    // Mục bảo mật cho mọi admin; trang tự ẩn phần chỉ dành cho superuser.
    expect(regular.find((node) => node.key === 'security')).toMatchObject({ href: '/quan-tri/bao-mat' })
    SUPERUSER_ONLY.forEach((key) => expect(leafKeys(tree(true))).toContain(key))
  })

  it('collects review queues, in the dashboard order, under one group', () => {
    const queues = tree().find((node) => node.key === 'queues')
    const queueLeaves = queues.children.filter((leaf) => QUEUE_CONFIG[leaf.badgeKey])

    expect(queues).toMatchObject({ defaultOpen: true })
    expect(queueLeaves.map((leaf) => leaf.badgeKey)).toEqual(
      Object.keys(QUEUE_CONFIG).filter((key) => !QUEUES_OUTSIDE_QUEUE_GROUP.includes(key)),
    )
    queueLeaves.forEach((leaf) => expect(leaf.href).toBe(QUEUE_CONFIG[leaf.badgeKey].to))
  })

  it('counts every queue badge on exactly one sidebar leaf', () => {
    const keysOf = (leaf) => leaf.badgeKeys || (leaf.badgeKey ? [leaf.badgeKey] : [])
    const queueKeys = leaves(tree(true)).flatMap(keysOf).filter((key) => QUEUE_CONFIG[key])
    expect(queueKeys.sort()).toEqual(Object.keys(QUEUE_CONFIG).sort())
    QUEUES_OUTSIDE_QUEUE_GROUP.forEach((key) => {
      const leaf = leaves(tree(true)).find((item) => keysOf(item).includes(key))
      expect(QUEUE_CONFIG[key].to.startsWith(leaf.href)).toBe(true)
    })
  })

  it('keeps the sidebar to the dashboard, five groups, security and settings', () => {
    const nodes = tree(true)
    expect(nodes.map((node) => node.key))
      .toEqual(['dashboard', 'queues', 'jobs', 'businesses', 'users', 'content', 'security', 'settings'])
    nodes.filter((node) => node.children).forEach((node) => expect(node.children.length).toBeGreaterThan(0))
    expect(nodes.find((node) => node.key === 'settings')).toMatchObject({ href: '/quan-tri/cau-hinh' })
  })

  it('lights the security leaf on every security section', () => {
    expect(active('/quan-tri/bao-mat/canh-bao')).toBe('security')
    expect(active('/quan-tri/bao-mat/yeu-cau-du-lieu')).toBe('security')
  })

  it('lights the queue for a queue tab and the directory for the plain list', () => {
    expect(active('/quan-tri/nha-tuyen-dung', '?tab=verification')).toBe('queue-recruiter-verification')
    expect(active('/quan-tri/nha-tuyen-dung', '?q=lan')).toBe('employer-list')
    expect(active('/quan-tri/nha-tuyen-dung/rp_1')).toBe('employer-list')
    expect(active('/quan-tri/cong-ty', '?tab=updates&company=co_1')).toBe('queue-company-updates')
    expect(active('/quan-tri/cong-ty/co_1')).toBe('company-list')
    expect(active('/quan-tri/blog', '?status=draft')).toBe('blog')
    expect(active('/quan-tri/tro-giup', '?review_due=overdue')).toBe('queue-knowledge-overdue')
  })

  it('lights the CV item on every CV sub-page', () => {
    expect(active('/quan-tri/cv/tong-quan')).toBe('cv-templates')
    expect(active('/quan-tri/cv/mau-cv/tpl_1')).toBe('cv-templates')
    expect(active('/quan-tri/cv/cv-nguoi-dung')).toBe('cv-templates')
  })

  it('keeps the dashboard as a direct top-level destination', () => {
    const dashboard = leaves(tree()).find((leaf) => leaf.key === 'dashboard')
    expect(dashboard).toMatchObject({
      href: '/quan-tri/tong-quan',
      breadcrumb: ['Tổng quan'],
      ancestors: [],
    })
  })
})

describe('searchAdminDestinations', () => {
  const destinations = leaves(tree(true))
  const labels = (query) => searchAdminDestinations(destinations, query).map((item) => item.label)

  it('ignores Vietnamese accents and case', () => {
    expect(labels('xac thuc')).toContain('Xác thực NTD')
    expect(labels('TÊN MIỀN')).toEqual(['Xác minh tên miền'])
  })

  it('matches words across the breadcrumb and ranks label prefixes first', () => {
    expect(labels('can xu ly bao cao')).toEqual(['Báo cáo tin', 'Báo cáo công ty'])
    expect(labels('cong ty')[0]).toBe('Công ty')
  })

  it('returns everything for an empty query and nothing for a miss', () => {
    expect(labels('  ')).toHaveLength(destinations.length)
    expect(labels('khong-ton-tai')).toEqual([])
  })
})
