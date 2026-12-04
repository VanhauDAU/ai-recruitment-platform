import { m } from '@/shared/config/i18n'

export const QUEUES_OUTSIDE_QUEUE_GROUP = ['privacy_requests']

export const ADMIN_NAVIGATION = [
  {
    key: 'dashboard',
    section: 'overview',
    label: m.admin_nav_dashboard(),
    iconKey: 'dashboard',
    routeRef: 'dashboard',
  },
  {
    key: 'queues',
    section: 'overview',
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
    section: 'records',
    label: m.admin_nav_jobs(),
    iconKey: 'jobs',
    children: [
      { key: 'job-list', label: m.admin_nav_jobs_all(), routeRef: 'jobModeration' },
      { key: 'held-jobs', label: m.admin_nav_jobs_held(), routeRef: 'jobModeration', query: { job_scope: 'held' } },
    ],
  },
  {
    key: 'businesses',
    section: 'records',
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
    section: 'records',
    label: m.admin_nav_users(),
    iconKey: 'accounts',
    children: [
      { key: 'candidate-accounts', label: m.admin_nav_candidates(), routeRef: 'accounts' },
      { key: 'blocked-accounts', label: m.admin_nav_users_restricted(), routeRef: 'accounts', query: { status: 'inactive,banned' } },
    ],
  },
  {
    key: 'content',
    section: 'records',
    label: m.admin_nav_content(),
    iconKey: 'content',
    children: [
      { key: 'blog', label: m.admin_nav_blog(), routeRef: 'blog' },
      { key: 'knowledgebase', label: m.admin_nav_knowledgebase(), routeRef: 'knowledgebase' },
      { key: 'cv-templates', label: m.admin_nav_cv_templates(), routeRef: 'cvOverview', matchSegment: '/cv' },
      { key: 'banners', label: m.admin_nav_banners(), routeRef: 'banners' },
      { key: 'announcements', label: m.admin_nav_announcements(), routeRef: 'announcements' },
      { key: 'catalog', label: m.admin_nav_catalog(), routeRef: 'catalog' },
    ],
  },
  {
    key: 'security',
    section: 'system',
    label: m.admin_nav_security(),
    iconKey: 'security',
    routeRef: 'securityCenter',
    badgeKeys: ['security_alerts', 'privacy_requests'],
  },
  {
    key: 'email',
    section: 'system',
    label: m.admin_nav_email(),
    iconKey: 'email',
    routeRef: 'emailDelivery',
  },
  {
    key: 'settings',
    section: 'system',
    label: m.admin_nav_settings(),
    iconKey: 'settings',
    routeRef: 'settings',
  },
]
