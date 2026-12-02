import { CalendarIcon, FileTextIcon } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { InterviewActions, useInterviewDialog } from '@/features/employer/interview/manage-interview'
import { SharedCvExport } from '@/features/employer/messaging/export-shared-cv'
import { ShareJobModal } from '@/features/employer/messaging/share-job'
import { m } from '@/shared/config/i18n'
import { ConnectInbox } from '@/widgets/common/connect-inbox'
import { ApplicationDetailDrawer, useInterviewScheduler, useStandaloneDrawer } from '@/widgets/employer/application-workspace'
import ConversationContext from './ui/ConversationContext'

/**
 * ProCV Connect trong workspace NTD: hộp thư lấp đầy vùng nội dung (khung mới không có lề).
 * "Xem hồ sơ" mở Sheet hồ sơ ngay trên hộp thư (`?application=`), Back hoặc đóng là về chat.
 */
export default function EmployerConnectPage() {
  const { conversationId } = useParams()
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
    <div className="h-[var(--workspace-viewport,100dvh)] min-h-[420px] [&_.pc-inbox]:rounded-none [&_.pc-inbox]:border-0">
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
          />
        )}
        renderCvActions={(message, conversation) => <SharedCvExport conversation={conversation} message={message} />}
      />
      {dialog?.type === 'job' && <ShareJobModal conversation={dialog.conversation} onClose={close} />}
      {interviewForm.dialog}
      <ApplicationDetailDrawer workspace={drawer} />
      {scheduler.dialog}
    </div>
  )
}
