import { ArrowLeftIcon } from 'lucide-react'
import { LabelChips } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { IconButton } from '@/shared/ui/core'
import { counterpartPresenceText } from '../lib/presence-text'
import CounterpartAvatar from './CounterpartAvatar'

export default function ConversationHeader({ conversation, portal, onBack, extra, counterpartAction }) {
  const { counterpart = {}, job = {}, application } = conversation
  const name = counterpart.name || m.connect_counterpart_fallback()
  const presenceText = counterpartPresenceText(counterpart)
  return (
    <header className="pc-thread-head">
      {onBack && <IconButton label={m.connect_back_to_list()} onClick={onBack}><ArrowLeftIcon /></IconButton>}
      <CounterpartAvatar
        src={counterpart.avatar_url}
        name={name}
        size={36}
        portal={portal}
        online={Boolean(counterpart.online)}
        action={counterpartAction}
      />
      <div className="pc-thread-head__text">
        <span className="pc-thread-head__line">
          <strong className="pc-thread-head__name">{name}</strong>
          <LabelChips labels={conversation.labels} max={2} className="pc-thread-head__labels" />
        </span>
        <span className="pc-thread-head__sub">
          {presenceText && (
            <span className={`pc-presence-text${counterpart.online ? ' pc-presence-text--online' : ''}`}>
              {presenceText}
            </span>
          )}
          {presenceText && job.title && <span className="pc-thread-head__sep" aria-hidden>·</span>}
          {job.title && <span className="pc-thread-head__job">{job.title}</span>}
        </span>
      </div>
      {(application?.status_label || job.stopped) && (
        <span className="pc-thread-head__status">{job.stopped ? m.connect_card_job_stopped() : application.status_label}</span>
      )}
      {extra}
    </header>
  )
}
