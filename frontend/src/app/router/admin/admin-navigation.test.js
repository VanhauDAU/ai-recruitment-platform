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
const SUPERUSER_ONLY = ['all-accounts', 'security-overview', 'security-alerts', 'security-sessions', 'access-control', 'settings']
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
    expect(regular.find((node) => node.key === 'security')?.children.map((leaf) => leaf.key))
      .toEqual(['security-audit', 'privacy-requests', 'pii-access'])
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

  it('gives every queue exactly one sidebar leaf so badges are counted once', () => {
    const queueLeaves = leaves(tree(true)).filter((leaf) => QUEUE_CONFIG[leaf.badgeKey])
    expect(queueLeaves.map((leaf) => leaf.badgeKey).sort()).toEqual(Object.keys(QUEUE_CONFIG).sort())
    queueLeaves.forEach((leaf) => expect(leaf.href).toBe(QUEUE_CONFIG[leaf.badgeKey].to))
  })

  it('keeps the sidebar to the dashboard, six groups and the settings leaf', () => {
    const [dashboard, ...rest] = tree(true)
    const settings = rest.pop()
    expect(dashboard.key).toBe('dashboard')
    expect(settings).toMatchObject({ key: 'settings', href: '/quan-tri/cau-hinh' })
    expect(rest.map((node) => node.key))
      .toEqual(['queues', 'jobs', 'businesses', 'users', 'content', 'security'])
    rest.forEach((node) => expect(node.children.length).toBeGreaterThan(0))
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
