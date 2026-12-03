import { m } from '@/shared/config/i18n'

/**
 * Admin sidebar: the dashboard plus a handful of collapsible groups, at most
 * two levels deep. Only one group is open at a time, so the sidebar stays short
 * while every destination is still one click away. Each destination appears
 * once; tabs that live inside a page (settings groups, CV sub-pages, blog
 * categories) stay on that page instead of being mirrored here.
 *
 * Queue leaves follow `QUEUE_CONFIG` in `entities/dashboard/admin-dashboard`
 * (same order and destination), so the sidebar, the bell and the dashboard
 * send an administrator to the same list. A queue that belongs to another
 * area (personal-data requests live in "Bảo mật & dữ liệu") is counted in that
 * leaf's `badgeKeys` and listed in `QUEUES_OUTSIDE_QUEUE_GROUP`.
 * The queue group is `hideWhenEmpty`: the sidebar lists only queues with work
 * waiting and drops the group when every queue is empty (the bell, the
 * dashboard and the ⌘K palette still reach every queue).
 */
export const QUEUES_OUTSIDE_QUEUE_GROUP = ['privacy_requests']

export const ADMIN_NAVIGATION = [
  {
    key: 'dashboard',
    label: m.admin_nav_dashboard(),
    iconKey: 'dashboard',
    routeRef: 'dashboard',
  },
  {
    key: 'queues',
    label: m.admin_nav_queues(),
    iconKey: 'queues',
    defaultOpen: true,
    hideWhenEmpty: true,
    children: [
      { key: 'queue-job-reports', label: m.admin_nav_queue_job_reports(), badgeKey: 'job_reports', routeRef: 'jobModeration', query: { tab: 'reports' } },
      { key: 'queue-company-reports', label: m.admin_nav_queue_company_reports(), badgeKey: 'company_reports', routeRef: 'companyReports' },
      { key: 'queue-company-content', label: m.admin_nav_queue_company_content(), badgeKey: 'company_content_changes', routeRef: 'companies', query: { tab: 'content-changes' } },
      { key: 'queue-recruiter-verification', label: m.admin_nav_queue_recruiter_verification(), badgeKey: 'recruiter_verification', routeRef: 'recruiters', query: { tab: 'verification' } },
      { key: 'queue-job-resubmissions', label: m.admin_nav_queue_job_resubmissions(), badgeKey: 'job_resubmissions', routeRef: 'jobModeration', query: { job_scope: 'resubmitted' } },
      { key: 'queue-domain-verification', label: m.admin_nav_queue_domain_verification(), badgeKey: 'domain_verification', routeRef: 'recruiters', query: { tab: 'domain-verification' } },
      { key: 'queue-company-joins', label: m.admin_nav_queue_company_joins(), badgeKey: 'company_join_requests', routeRef: 'companies', query: { tab: 'join-requests' } },
      { key: 'queue-company-updates', label: m.admin_nav_queue_company_updates(), badgeKey: 'company_updates', routeRef: 'companies', query: { tab: 'updates' } },
      { key: 'queue-knowledge-overdue', label: m.admin_nav_queue_knowledge_overdue(), badgeKey: 'knowledge_overdue', routeRef: 'knowledgebase', query: { review_due: 'overdue' } },
    ],
  },
  {
    key: 'jobs',
    label: m.admin_nav_jobs(),
    iconKey: 'jobs',
    children: [
      { key: 'job-list', label: m.admin_nav_jobs_all(), routeRef: 'jobModeration' },
      { key: 'held-jobs', label: m.admin_nav_jobs_held(), routeRef: 'jobModeration', query: { job_scope: 'held' } },
    ],
  },
  {
    key: 'businesses',
    label: m.admin_nav_businesses(),
    iconKey: 'companies',
    children: [
      { key: 'company-list', label: m.admin_nav_companies(), routeRef: 'companies' },
      { key: 'employer-list', label: m.admin_nav_recruiters(), routeRef: 'recruiters' },
      { key: 'employer-restricted', label: m.admin_nav_recruiters_restricted(), routeRef: 'recruiters', query: { status: 'inactive,banned' } },
    ],
  },
  {
    key: 'users',
    label: m.admin_nav_users(),
    iconKey: 'accounts',
    children: [
      { key: 'candidate-accounts', label: m.admin_nav_candidates(), routeRef: 'accounts' },
      { key: 'blocked-accounts', label: m.admin_nav_users_restricted(), routeRef: 'accounts', query: { status: 'inactive,banned' } },
    ],
  },
  {
    key: 'content',
    label: m.admin_nav_content(),
    iconKey: 'content',
    children: [
      { key: 'blog', label: m.admin_nav_blog(), routeRef: 'blog' },
      { key: 'knowledgebase', label: m.admin_nav_knowledgebase(), routeRef: 'knowledgebase' },
      // Every CV page shares one in-page tab bar, so the whole /cv area lights this item.
      { key: 'cv-templates', label: m.admin_nav_cv_templates(), routeRef: 'cvOverview', matchSegment: '/cv' },
      { key: 'banners', label: m.admin_nav_banners(), routeRef: 'banners' },
      { key: 'announcements', label: m.admin_nav_announcements(), routeRef: 'announcements' },
      { key: 'catalog', label: m.admin_nav_catalog(), routeRef: 'catalog' },
    ],
  },
  {
    // Một trang có menu mục bên trong (như Cấu hình hệ thống): giám sát, kiểm toán, truy cập, dữ liệu cá nhân.
    key: 'security',
    label: m.admin_nav_security(),
    iconKey: 'security',
    routeRef: 'securityCenter',
    badgeKeys: ['security_alerts', 'privacy_requests'],
  },
  {
    key: 'settings',
    label: m.admin_nav_settings(),
    iconKey: 'settings',
    routeRef: 'settings',
  },
]
