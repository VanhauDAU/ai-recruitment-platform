import { canAccessAdminRoute } from '@/entities/account/admin-access'
import { adminPath } from '@/shared/config/portals'

function accessAllowed(access, adminAccess) {
  return !access?.superuser || adminAccess.isSuperuser
}

function queryString(query = {}) {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== '' && value != null) params.set(key, String(value))
  })
  const value = params.toString()
  return value ? `?${value}` : ''
}

export function buildAdminNavigation(navigation, routes, adminAccess) {
  const routesById = new Map(routes.map((route) => [route.id, route]))

  const resolveNode = (node) => {
    if (!accessAllowed(node.access, adminAccess)) return null
    if (node.children) {
      const children = node.children.map(resolveNode).filter(Boolean)
      return children.length ? { ...node, children } : null
    }

    const route = routesById.get(node.routeRef)
    if (!route || !canAccessAdminRoute(route, adminAccess)) return null
    const path = adminPath(route.segment)
    return {
      ...node,
      path,
      matchPath: node.matchSegment ? adminPath(node.matchSegment) : path,
      href: `${path}${queryString(node.query)}`,
      route,
    }
  }

  return navigation.map(resolveNode).filter(Boolean)
}

export function flattenAdminNavigation(navigation) {
  const leaves = []

  const visit = (nodes, breadcrumb = [], ancestors = []) => {
    nodes.forEach((node) => {
      if (node.children?.length) {
        visit(
          node.children,
          [...breadcrumb, node.label],
          [...ancestors, node.key],
        )
        return
      }
      leaves.push({
        ...node,
        breadcrumb: [...breadcrumb, node.label],
        ancestors,
      })
    })
  }

  visit(navigation)
  return leaves
}

function queryMatches(query, searchParams) {
  return Object.entries(query || {}).every(
    ([key, value]) => searchParams.get(key) === String(value),
  )
}

export function findActiveAdminNavigation(navigation, pathname, search = '') {
  const searchParams = new URLSearchParams(search)
  const candidates = flattenAdminNavigation(navigation)
    .filter((leaf) => (
      leaf.matchPath
      && (pathname === leaf.matchPath || pathname.startsWith(`${leaf.matchPath}/`))
      && queryMatches(leaf.query, searchParams)
    ))
    .sort((left, right) => {
      const queryScore = Object.keys(right.query || {}).length - Object.keys(left.query || {}).length
      return queryScore || right.matchPath.length - left.matchPath.length
    })
  return candidates[0] || null
}

export function hasBadgeKey(nodes, badgeKeys) {
  return nodes.some((node) => (
    badgeKeys.includes(node.badgeKey)
    || node.badgeKeys?.some((key) => badgeKeys.includes(key))
    || (node.children && hasBadgeKey(node.children, badgeKeys))
  ))
}

/** Số hàng chờ theo khóa badge (`{ [key]: { count, overdue } }`) từ `/admin/dashboard/queues/`. */
export function queueBadgeCounts(summary) {
  const counts = Object.fromEntries(
    (summary?.queues || []).map(({ key, count, overdue }) => [key, { count, overdue }]),
  )
  counts.knowledge_overdue = { count: summary?.knowledge_review_overdue || 0, overdue: 0 }
  return counts
}

/** Gắn `badgeCount`/`badgeOverdue` vào từng mục; nhóm cộng dồn số của các mục con. */
export function attachBadgeCounts(nodes, counts) {
  return nodes.map((node) => {
    const children = node.children ? attachBadgeCounts(node.children, counts) : undefined
    const own = (node.badgeKeys || (node.badgeKey ? [node.badgeKey] : []))
      .map((key) => counts[key])
      .filter(Boolean)
      .reduce((total, item) => ({
        count: total.count + Number(item.count || 0),
        overdue: total.overdue + Number(item.overdue || 0),
      }), { count: 0, overdue: 0 })
    const sum = (field) => children?.reduce((total, child) => total + Number(child[field] || 0), 0) || 0
    return {
      ...node,
      badgeCount: own.count + sum('badgeCount'),
      badgeOverdue: own.overdue + sum('badgeOverdue'),
      ...(children ? { children } : {}),
    }
  })
}

/** Nhóm `hideWhenEmpty` (Cần xử lý) chỉ giữ mục con còn việc; hết việc thì ẩn cả nhóm. */
export function hideEmptyGroups(nodes) {
  return nodes.flatMap((node) => {
    if (!node.hideWhenEmpty || !node.children) return [node]
    const children = node.children.filter((child) => child.badgeCount > 0)
    return children.length ? [{ ...node, children }] : []
  })
}
