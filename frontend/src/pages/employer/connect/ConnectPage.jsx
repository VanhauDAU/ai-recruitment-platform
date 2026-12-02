import { CalendarOutlined, FileTextOutlined } from '@ant-design/icons'
import { useState } from 'react'
import { useParams } from 'react-router'
import { InterviewActions, useInterviewDialog } from '@/features/employer/interview/manage-interview'
import { SharedCvExport } from '@/features/employer/messaging/export-shared-cv'
import { ShareJobModal } from '@/features/employer/messaging/share-job'
import { m } from '@/shared/config/i18n'
import { ConnectInbox } from '@/widgets/common/connect-inbox'
import ConversationContext from './ui/ConversationContext'

/** ProCV Connect inside the employer workspace; fills the area under the route bar. */
export default function EmployerConnectPage() {
  const { conversationId } = useParams()
  const [dialog, setDialog] = useState(null)
  const close = () => setDialog(null)
  const interviewForm = useInterviewDialog()
  const schedule = (conversation, previous = null) => interviewForm.open({
    target: { conversation },
    mode: previous ? 'reschedule' : 'create',
    previous,
  })

  return (
    <div className="employer-connect">
      <ConnectInbox
        portal="employer"
        conversationId={conversationId}
        emptyListHint={m.connect_employer_empty_list()}
        contextTitle={m.connect_employer_context_title()}
        renderContext={({ conversation }) => (
          <ConversationContext conversation={conversation} onSchedule={() => schedule(conversation)} />
        )}
        attachItems={(conversation) => [
          { key: 'job', icon: <FileTextOutlined />, label: m.connect_attach_job(), onClick: () => setDialog({ type: 'job', conversation }) },
          {
            key: 'interview',
            icon: <CalendarOutlined />,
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
          />
        )}
        renderCvActions={(message, conversation) => <SharedCvExport conversation={conversation} message={message} />}
      />
      {dialog?.type === 'job' && <ShareJobModal conversation={dialog.conversation} onClose={close} />}
      {interviewForm.dialog}
    </div>
  )
}
