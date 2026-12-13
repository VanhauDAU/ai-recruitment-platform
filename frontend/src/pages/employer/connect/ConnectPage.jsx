import { CalendarIcon, FileTextIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { EMPLOYER_CONNECT_WINDOW, useConnectUnreadCount } from '@/entities/messaging/conversation'
import { interviewRoundLabel } from '@/entities/messaging/interview'
import { BrandLogo, useSiteSettings } from '@/entities/system/site-settings'
import { MessageSoundSettings } from '@/features/common/messaging/configure-message-sound'
import { InviteReviewDialog } from '@/features/employer/candidate/share-application-review'
import { InterviewActions, useInterviewDialog } from '@/features/employer/interview/manage-interview'
import { RoundReviewActions } from '@/features/employer/interview/review-interview'
import { SharedCvExport } from '@/features/employer/messaging/export-shared-cv'
import { ShareJobModal } from '@/features/employer/messaging/share-job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { ConnectInbox } from '@/widgets/common/connect-inbox'
import { ApplicationDetailDrawer, useInterviewScheduler, useStandaloneDrawer } from '@/widgets/employer/application-workspace'
import ConversationContext from './ui/ConversationContext'
import '@/shared/ui/theme/workspace-utilities.css'

export default function EmployerConnectPage() {
  const { conversationId } = useParams()
  const { user } = useSession()
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  useConnectUnreadCount('employer', { enabled: connectEnabled, user })
  useEffect(() => {
    window.name = EMPLOYER_CONNECT_WINDOW
    return () => { window.name = '' }
  }, [])
  const [dialog, setDialog] = useState(null)
  const close = () => setDialog(null)
  const interviewForm = useInterviewDialog()
  const scheduler = useInterviewScheduler()
  const drawer = useStandaloneDrawer({ scheduleInterview: scheduler.schedule })
  const schedule = (conversation, previous = null) => interviewForm.open({
    target: { conversation },
    mode: previous ? 'reschedule' : 'create',
    previous,
  })

  return (
    <div className="ds-native connect-page">
      <header className="connect-page__bar">
        <BrandLogo variant="mark" to={employerAppPath('/tong-quan')} imageClassName="h-8" />
        <strong className="connect-page__title">{m.connect_title()}</strong>
        <Link to={employerAppPath('/tong-quan')} className="connect-page__home">{m.connect_employer_back_workspace()}</Link>
        {connectEnabled && <MessageSoundSettings />}
      </header>
      <main className="connect-page__body">
        <ConnectInbox
          portal="employer"
          conversationId={conversationId}
          emptyListHint={m.connect_employer_empty_list()}
          contextTitle={m.connect_employer_context_title()}
          renderContext={({ conversation }) => (
            <ConversationContext
              conversation={conversation}
              onSchedule={() => schedule(conversation)}
              onOpenApplication={(application) => drawer.openApplication(application)}
            />
          )}
          getCounterpartAction={(conversation) => {
            if (!conversation.application) return null
            const name = conversation.counterpart?.name || m.connect_counterpart_fallback()
            return {
              onClick: () => drawer.openApplication(conversation.application),
              label: m.connect_view_candidate_profile({ name }),
            }
          }}
          attachItems={(conversation) => [
            { key: 'job', icon: <FileTextIcon />, label: m.connect_attach_job(), onClick: () => setDialog({ type: 'job', conversation }) },
            {
              key: 'interview',
              icon: <CalendarIcon />,
              label: m.connect_attach_interview(),
              disabled: !conversation.application,
              onClick: () => schedule(conversation),
            },
          ]}
          renderInterviewActions={(message, conversation) => (
            <InterviewActions
              interview={message.interview}
              candidateName={conversation.counterpart?.name || ''}
              conversationId={conversation.public_id}
              showCalendar={false}
              onReschedule={(interview) => schedule(conversation, interview)}
            >
              <RoundReviewActions
                interview={message.interview}
                roundLabel={interviewRoundLabel(message.interview)}
                candidateName={conversation.counterpart?.name || ''}
                renderInvite={(onClose, onSent) => (
                  <InviteReviewDialog
                    publicId={message.interview.application_public_id}
                    candidateName={conversation.counterpart?.name || ''}
                    jobTitle={message.interview.job?.title || ''}
                    defaultRound={message.interview.public_id}
                    onSent={onSent}
                    onClose={onClose}
                  />
                )}
              />
            </InterviewActions>
          )}
          renderCvActions={(message, conversation) => <SharedCvExport conversation={conversation} message={message} />}
        />
      </main>
      {dialog?.type === 'job' && <ShareJobModal conversation={dialog.conversation} onClose={close} />}
      {interviewForm.dialog}
      <ApplicationDetailDrawer workspace={drawer} />
      {scheduler.dialog}
    </div>
  )
}
