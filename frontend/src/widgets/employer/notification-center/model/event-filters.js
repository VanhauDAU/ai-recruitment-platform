import {
  ActivityIcon,
  ArrowLeftRightIcon,
  BadgeCheckIcon,
  BriefcaseIcon,
  CalendarXIcon,
  CircleAlertIcon,
  CircleXIcon,
  CrownIcon,
  FileTextIcon,
  FileXIcon,
  FlagIcon,
  HourglassIcon,
  LayoutGridIcon,
  Link2OffIcon,
  MegaphoneIcon,
  NotebookPenIcon,
  PencilLineIcon,
  RocketIcon,
  RotateCcwIcon,
  Share2Icon,
  ShieldCheckIcon,
  ShieldOffIcon,
  StarIcon,
  TimerIcon,
  Trash2Icon,
  UserCheckIcon,
  UserCogIcon,
  UserMinusIcon,
  UserPlusIcon,
  UserRoundPlusIcon,
  UsersIcon,
  UserXIcon,
} from 'lucide-react'
import { m } from '@/shared/config/i18n'

// Event groups of the notification and history pages (`category` of the API).
// `countKey` reads `unread_counts` or `category_counts`.
export const EMPLOYER_EVENT_CATEGORIES = [
  { value: '', countKey: 'all', icon: LayoutGridIcon, label: m.employer_workspace_event_category_all() },
  { value: 'applications', countKey: 'applications', icon: UsersIcon, label: m.employer_workspace_event_category_applications() },
  { value: 'jobs', countKey: 'jobs', icon: BriefcaseIcon, label: m.employer_workspace_event_category_jobs() },
  { value: 'campaigns', countKey: 'campaigns', icon: MegaphoneIcon, label: m.employer_workspace_event_category_campaigns() },
  { value: 'company', countKey: 'company', icon: ShieldCheckIcon, label: m.employer_workspace_event_category_company() },
]

export const EVENT_CATEGORY_BY_VALUE = Object.fromEntries(EMPLOYER_EVENT_CATEGORIES.map((item) => [item.value, item]))

/** The group of an event; unknown groups read as company events. */
export const eventCategory = (value) => EVENT_CATEGORY_BY_VALUE[value] || EVENT_CATEGORY_BY_VALUE.company

// Segmented value of an "all" option, which has no query param on the URL.
export const ALL = 'all'

// `days` of the history API; "all" keeps the whole 24-month retention.
export const EMPLOYER_ACTIVITY_PERIODS = [
  { value: ALL, label: m.employer_workspace_activity_period_all() },
  { value: '7', label: m.employer_workspace_activity_period_days({ days: 7 }) },
  { value: '30', label: m.employer_workspace_activity_period_days({ days: 30 }) },
  { value: '90', label: m.employer_workspace_activity_period_days({ days: 90 }) },
]

// The icon that says what happened; unlisted events use their group's icon.
export const EVENT_ICONS = {
  application_received: UserPlusIcon,
  application_withdrawn: UserMinusIcon,
  search_invitation_accepted: UserCheckIcon,
  search_invitation_declined: UserXIcon,
  application_review_submitted: StarIcon,
  application_awaiting_reply: HourglassIcon,
  job_changes_requested: PencilLineIcon,
  jobs_handed_over: ArrowLeftRightIcon,
  campaign_activated: RocketIcon,
  campaign_activation_failed: CircleAlertIcon,
  campaign_ending_soon: TimerIcon,
  campaign_auto_completed: FlagIcon,
  campaign_health_alert: ActivityIcon,
  social_post_failed: Share2Icon,
  social_post_delete_failed: Trash2Icon,
  social_connection_expired: Link2OffIcon,
  social_connection_expiring: Link2OffIcon,
  verification_approved: BadgeCheckIcon,
  verification_changes_requested: NotebookPenIcon,
  verification_rejected: CircleXIcon,
  verification_revoked: ShieldOffIcon,
  verification_expired: CalendarXIcon,
  document_changes_requested: FileTextIcon,
  document_rejected: FileXIcon,
  company_link_removed: Link2OffIcon,
  company_page_editor_granted: UserCogIcon,
  company_page_editor_revoked: UserMinusIcon,
  company_content_reverted: RotateCcwIcon,
  company_join_requested: UserRoundPlusIcon,
  company_join_approved: UserCheckIcon,
  company_join_rejected: UserXIcon,
  company_ownership_changed: CrownIcon,
}
