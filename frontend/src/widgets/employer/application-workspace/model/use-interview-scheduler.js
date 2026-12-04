import { useInterviewDialog } from '@/features/employer/interview/manage-interview'
import { m } from '@/shared/config/i18n'

/**
 * One interview form for the whole workspace (drawer, table, Kanban) and the calendar
 * page: `schedule(application, { mode, previous, roundNumber, initialDate, moveOnly, onDone })`.
 * `moveOnly` adds "Chỉ chuyển trạng thái" for a move to "Phỏng vấn" without a time.
 */
export default function useInterviewScheduler() {
  const form = useInterviewDialog()
  function schedule(application, { mode = 'create', previous = null, roundNumber = 0, initialDate = '', moveOnly, onDone } = {}) {
    form.open({
      target: { application: application.public_id },
      mode,
      previous,
      roundNumber,
      initialDate,
      candidateName: application.candidate_name || application.candidate_email || m.employer_workspace_app_candidate_fallback(),
      jobTitle: application.job_title || '',
      onStatusOnly: moveOnly,
      onDone,
    })
  }
  return { schedule, dialog: form.dialog }
}
