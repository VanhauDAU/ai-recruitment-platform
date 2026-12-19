import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { companyDetailPath } from '@/entities/company/company'
import { jobDetailPath } from '@/entities/job/job'
import {
  connectPath,
  conversationKeys,
  getConnectAppliedJobs,
  useStartConversation,
} from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { Avatar, Badge, Button, SkeletonText } from '@/shared/ui/core'

export default function AppliedJobsPanel({ activeId }) {
  const navigate = useNavigate()
  const query = useQuery({ queryKey: conversationKeys.appliedJobs(), queryFn: getConnectAppliedJobs })
  const start = useStartConversation('candidate')
  const items = query.data || []

  if (query.isPending) return [0, 1, 2].map((key) => <SkeletonText key={key} avatar lines={2} className="pc-context__skeleton" />)
  if (query.isError) return <p className="pc-note">{m.connect_applied_load_failed()}</p>
  if (!items.length) {
    return (
      <p className="pc-note">
        {m.connect_applied_empty()} <Link to="/viec-lam" className="pc-link">{m.connect_applied_find_jobs()}</Link>
      </p>
    )
  }
  return (
    <ul className="pc-context">
      {items.map((item) => {
        const conversationId = item.conversation_public_id
        const companyName = item.company?.name || m.connect_counterpart_fallback()
        const avatar = <Avatar src={item.company?.logo_url} name={item.company?.name} size={36} fallback="initials" />
        return (
          <li key={item.application_public_id} className="pc-context__row">
            {item.company?.slug ? (
              <Link
                to={companyDetailPath(item.company.slug)}
                className="pc-avatar-action"
                aria-label={m.connect_view_company({ name: companyName })}
                title={m.connect_view_company({ name: companyName })}
              >
                {avatar}
              </Link>
            ) : avatar}
            <span className="pc-context__row-text">
              <Link to={jobDetailPath(item.job)} className="pc-context__row-title">{item.job.title}</Link>
              <span className="pc-context__row-sub">{item.company?.name}</span>
            </span>
            {conversationId === activeId && activeId ? (
              <Badge tone="brand">{m.connect_context_current()}</Badge>
            ) : conversationId ? (
              <Button size="sm" onClick={() => navigate(connectPath('candidate', conversationId))}>{m.connect_message_action()}</Button>
            ) : item.can_start && (
              <Button
                size="sm"
                loading={start.isPending && start.variables?.job === item.job.public_id}
                onClick={() => start.mutate({ job: item.job.public_id })}
              >
                {m.connect_message_action()}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
