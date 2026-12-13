import { FileTextIcon, MessageCircleIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { companyDetailPath } from '@/entities/company/company'
import { useConnectUnreadCount } from '@/entities/messaging/conversation'
import { BrandLogo, useSiteSettings } from '@/entities/system/site-settings'
import { MessageSoundSettings } from '@/features/common/messaging/configure-message-sound'
import { CandidateNotificationFeed, useCandidateNotifications } from '@/features/main/account/view-candidate-notifications'
import { AppliedJobsPanel } from '@/features/main/messaging/browse-applied-jobs'
import { InterviewResponse } from '@/features/main/interview/respond-interview'
import { ShareCvModal } from '@/features/main/messaging/share-cv'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { ConnectInbox } from '@/widgets/common/connect-inbox'
import { CandidateAccountPanel } from '@/widgets/main/header'
import ConnectTabBar from './ui/ConnectTabBar'
import { CONNECT_TABS } from './ui/connect-tabs'
import './ui/connect-tabs.css'

export default function ConnectPage() {
  const { conversationId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sharingCv, setSharingCv] = useState(null)
  const phone = !useMediaQuery('(min-width: 768px)')
  const { user, logout } = useSession()
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const unreadChats = useConnectUnreadCount('candidate', { enabled: connectEnabled, user })
  const requested = searchParams.get('tab')
  const tab = CONNECT_TABS.some((item) => item.key === requested) ? requested : 'chats'
  const tabs = phone && !conversationId
  const notifications = useCandidateNotifications({ open: tabs && tab === 'notifications', scope: 'connect' })
  const selectTab = (key) => setSearchParams(key === 'chats' ? {} : { tab: key }, { replace: true })
  const title = tabs && tab !== 'chats' ? CONNECT_TABS.find((item) => item.key === tab).label() : m.connect_title()

  return (
    <div className="ds-native connect-page">
      <header className="connect-page__bar">
        <BrandLogo variant="mark" to="/" imageClassName="h-8" />
        <strong className="connect-page__title">{title}</strong>
        <Link to="/" className="connect-page__home">{m.connect_back_home()}</Link>
        {connectEnabled && <MessageSoundSettings />}
      </header>
      <main className={`connect-page__body${tabs ? ' connect-page__body--tabs' : ''}`}>
        {tabs && tab === 'jobs' && <div className="connect-page__pane"><AppliedJobsPanel /></div>}
        {tabs && tab === 'notifications' && (
          <div className="connect-page__pane">
            <CandidateNotificationFeed
              notifications={notifications}
              emptyHint={m.connect_notifications_empty_hint()}
              label={<><MessageCircleIcon aria-hidden className="size-3.5 shrink-0" /> {m.connect_notifications_scope()}</>}
            />
          </div>
        )}
        {tabs && tab === 'menu' && (
          <div className="connect-page__pane"><CandidateAccountPanel user={user} logout={logout} onClose={() => {}} /></div>
        )}
        {(!tabs || tab === 'chats') && (
          <ConnectInbox
            portal="candidate"
            conversationId={conversationId}
            emptyListHint={m.connect_candidate_empty_list()}
            contextTitle={m.connect_candidate_context_title()}
            contextWithoutConversation={!phone}
            renderContext={() => <AppliedJobsPanel activeId={conversationId} />}
            getCounterpartAction={(conversation) => {
              const slug = conversation.company?.slug
              if (!slug) return null
              const name = conversation.company?.name || conversation.counterpart?.name || m.connect_counterpart_fallback()
              return { to: companyDetailPath(slug), label: m.connect_view_company({ name }) }
            }}
            attachItems={(conversation) => [
              { key: 'cv', icon: <FileTextIcon />, label: m.connect_attach_cv(), onClick: () => setSharingCv(conversation) },
            ]}
            renderInterviewActions={(message, conversation) => (
              <InterviewResponse interview={message.interview} conversationId={conversation.public_id} />
            )}
          />
        )}
      </main>
      {tabs && (
        <ConnectTabBar
          active={tab}
          onChange={selectTab}
          badges={{ chats: unreadChats, notifications: notifications.unreadCount }}
          dots={{ menu: user ? !user.email_verified : false }}
        />
      )}
      {sharingCv && <ShareCvModal conversation={sharingCv} onClose={() => setSharingCv(null)} />}
    </div>
  )
}
