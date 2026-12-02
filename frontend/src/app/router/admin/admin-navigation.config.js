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
 * area (personal-data requests live with security) keeps its badge there and
 * is listed in `QUEUES_OUTSIDE_QUEUE_GROUP`.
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
      { key: 'candidate-accounts', label: m.admin_nav_candidates(), routeRef: 'accounts', query: { tab: 'candidate' } },
      { key: 'blocked-accounts', label: m.admin_nav_users_restricted(), routeRef: 'accounts', query: { status: 'inactive,banned' } },
      { key: 'all-accounts', label: m.admin_nav_users_all(), routeRef: 'accounts', access: { superuser: true } },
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
    key: 'security',
    label: m.admin_nav_security(),
    iconKey: 'security',
    children: [
      { key: 'security-overview', label: m.admin_nav_security_overview(), routeRef: 'securityOverview' },
      { key: 'security-alerts', label: m.admin_nav_security_alerts(), badgeKey: 'security_alerts', routeRef: 'securityAlerts' },
      { key: 'security-audit', label: m.admin_nav_security_audit(), routeRef: 'securityAudit' },
      { key: 'security-sessions', label: m.admin_nav_security_sessions(), routeRef: 'securitySessions' },
      { key: 'access-control', label: m.admin_nav_access_control(), badgeKey: 'admin_invitations', routeRef: 'accessControl' },
      { key: 'privacy-requests', label: m.admin_nav_queue_privacy_requests(), badgeKey: 'privacy_requests', routeRef: 'privacyRequests' },
      { key: 'pii-access', label: m.admin_nav_pii_access(), routeRef: 'piiAccess' },
    ],
  },
  {
    key: 'settings',
    label: m.admin_nav_settings(),
    iconKey: 'settings',
    routeRef: 'settings',
  },
]
