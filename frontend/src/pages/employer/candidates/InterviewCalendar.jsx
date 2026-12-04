import { ApplicationDetailDrawer, InterviewCvPanel, useInterviewScheduler, useStandaloneDrawer } from '@/widgets/employer/application-workspace'
import { InterviewCalendar, useInterviewCalendarPage } from '@/widgets/employer/interview-calendar'

export default function EmployerInterviewCalendar() {
  const calendar = useInterviewCalendarPage()
  const scheduler = useInterviewScheduler()
  const drawer = useStandaloneDrawer({ siblings: calendar.siblings, scheduleInterview: scheduler.schedule })

  return (
    <>
      <InterviewCalendar
        calendar={calendar}
        onOpenApplication={(interview) => drawer.openApplication({ public_id: interview.application_public_id }, 'interviews')}
        onSchedule={(application, options) => scheduler.schedule(application, options)}
        onScheduleMany={scheduler.scheduleMany}
        renderCv={(interview) => (
          <InterviewCvPanel applicationId={interview.application_public_id} candidateName={interview.candidate?.name || ''} />
        )}
      />
      <ApplicationDetailDrawer workspace={drawer} />
      {scheduler.dialog}
    </>
  )
}
