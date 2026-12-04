import { BarChart3Icon, BellRingIcon, InboxIcon, MailIcon, MessageSquareIcon, ShieldCheckIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  employerNotificationKeys,
  getEmployerNotificationPreferences,
  updateEmployerNotificationPreferences,
} from '@/entities/notification/employer-notification'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Badge, QueryState, SkeletonText, Switch } from '@/shared/ui/core'

const TOGGLES = [
  { field: 'intermediate_verification_email', icon: MailIcon, title: m.employer_account_notify_document_title, description: m.employer_account_notify_document_desc },
  { field: 'new_application_email', icon: InboxIcon, title: m.employer_account_notify_application_title, description: m.employer_account_notify_application_desc },
  { field: 'campaign_weekly_report_email', icon: BarChart3Icon, title: m.employer_account_notify_weekly_title, description: m.employer_account_notify_weekly_desc },
  { field: 'recruiter_reminder_email', icon: BellRingIcon, title: m.employer_account_notify_reminder_title, description: m.employer_account_notify_reminder_desc },
  { field: 'connect_message_email', icon: MessageSquareIcon, title: m.employer_account_notify_message_title, description: m.employer_account_notify_message_desc },
]

/** Một tùy chọn thông báo: biểu tượng, tên, mô tả và công tắc (hoặc nhãn khi luôn bật). */
function PreferenceRow({ icon: Icon, title, description, control }) {
  const titleId = `pref-${title.replace(/\s+/g, '-')}`
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-lg text-fg-muted"><Icon aria-hidden /></span>
      <div className="min-w-0">
        <p id={titleId} className="text-sm font-semibold text-fg">{title}</p>
        <p className="mt-1 text-sm leading-6 text-fg-subtle">{description}</p>
      </div>
      <div className="pt-1">{control(titleId)}</div>
    </li>
  )
}

/** Tùy chọn email của NTD; email quyết định xác thực quan trọng luôn bật. */
export default function EmployerNotificationPreferences() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: employerNotificationKeys.preferences(), queryFn: getEmployerNotificationPreferences })
  const mutation = useMutation({
    mutationFn: ({ field, checked }) => updateEmployerNotificationPreferences({ [field]: checked }),
    onSuccess: (data) => {
      queryClient.setQueryData(employerNotificationKeys.preferences(), data)
      toast.success(m.employer_account_notify_saved())
    },
    onError: () => toast.error(m.employer_account_notify_save_failed()),
  })

  return (
    <QueryState query={query} skeleton={<SkeletonText lines={4} />} isEmpty={() => false}>
      {(preferences = {}) => (
        <ul className="flex flex-col divide-y divide-line">
          <PreferenceRow
            icon={ShieldCheckIcon}
            title={m.employer_account_notify_decision_title()}
            description={m.employer_account_notify_decision_desc()}
            control={() => <Badge tone="success">{m.employer_account_settings_active()}</Badge>}
          />
          {TOGGLES.map((item) => (
            <PreferenceRow
              key={item.field}
              icon={item.icon}
              title={item.title()}
              description={item.description()}
              control={(titleId) => (
                <Switch
                  aria-labelledby={titleId}
                  checked={preferences[item.field] !== false}
                  loading={mutation.isPending && mutation.variables?.field === item.field}
                  onChange={(checked) => mutation.mutate({ field: item.field, checked })}
                />
              )}
            />
          ))}
        </ul>
      )}
    </QueryState>
  )
}
