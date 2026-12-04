import { ApplicationDetailDrawer, InterviewCvPanel, useInterviewScheduler, useStandaloneDrawer } from '@/widgets/employer/application-workspace'
import { InterviewCalendar, useInterviewCalendarPage } from '@/widgets/employer/interview-calendar'

/**
 * Lịch phỏng vấn: bấm một buổi của mình mở Sheet hồ sơ ngay trên trang (tab Phỏng vấn);
 * thông báo `?itv=` của người tổ chức cũng mở thẳng Sheet đó. Người phỏng vấn/người được
 * mời chấm đọc CV gốc và hồ sơ trích xuất ngay trong khung xem nhanh.
 */
export default function EmployerInterviewCalendar() {
  const calendar = useInterviewCalendarPage()
  const scheduler = useInterviewScheduler()
  const drawer = useStandaloneDrawer({ siblings: calendar.siblings, scheduleInterview: scheduler.schedule })

  return (
    <>
      <InterviewCalendar
        calendar={calendar}
        onOpenApplication={(interview) => drawer.openApplication({ public_id: interview.application_public_id }, 'interviews')}
        onSchedule={(application) => scheduler.schedule(application)}
        renderCv={(interview) => (
          <InterviewCvPanel applicationId={interview.application_public_id} candidateName={interview.candidate?.name || ''} />
        )}
      />
      <ApplicationDetailDrawer workspace={drawer} />
      {scheduler.dialog}
    </>
  )
}
