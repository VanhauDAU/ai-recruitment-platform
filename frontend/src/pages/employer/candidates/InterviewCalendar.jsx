import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { ApplicationDetailDrawer, useInterviewScheduler, useStandaloneDrawer } from '@/widgets/employer/application-workspace'
import { InterviewCalendar, useInterviewCalendar } from '@/widgets/employer/interview-calendar'

/**
 * Lịch phỏng vấn: bấm một buổi của mình mở drawer hồ sơ ngay trên trang (tab Phỏng vấn);
 * thông báo `?itv=` của người tổ chức cũng mở thẳng drawer đó.
 */
export default function EmployerInterviewCalendar() {
  const [, setSearchParams] = useSearchParams()
  const calendar = useInterviewCalendar()
  const scheduler = useInterviewScheduler()
  // Hồ sơ của các buổi mình tổ chức, theo thứ tự trên màn hình, cho ‹ › trong drawer.
  const siblings = useMemo(() => {
    const seen = new Map()
    for (const item of [calendar.focus, ...calendar.interviews]) {
      if (item?.access === 'organizer' && item.application_public_id && !seen.has(item.application_public_id)) {
        seen.set(item.application_public_id, {
          public_id: item.application_public_id,
          job: item.job.public_id,
          candidate: item.candidate.public_id,
        })
      }
    }
    return [...seen.values()]
  }, [calendar.focus, calendar.interviews])
  const drawer = useStandaloneDrawer({ siblings, scheduleInterview: scheduler.schedule })

  const focus = calendar.focus
  useEffect(() => {
    if (focus?.access !== 'organizer' || !focus.application_public_id) return
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      next.delete('itv')
      next.set('application', focus.application_public_id)
      next.set('tab', 'interviews')
      return next
    }, { replace: true })
  }, [focus, setSearchParams])

  return (
    <>
      <InterviewCalendar
        calendar={calendar}
        onOpenApplication={(interview) => drawer.openApplication({ public_id: interview.application_public_id }, 'interviews')}
        onSchedule={(application) => scheduler.schedule(application)}
      />
      <ApplicationDetailDrawer workspace={drawer} />
      {scheduler.dialog}
    </>
  )
}
