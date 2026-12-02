import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { applicationKeys, getRecruiterApplicationPage, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { Button, ChoiceCard, Dialog, EmptyState, SearchInput, SkeletonText } from '@/shared/ui/core'

// Hồ sơ còn đang xét: mới, đã xem, phù hợp, đang phỏng vấn.
const OPEN_STATUSES = ['submitted', 'viewed', 'shortlisted', 'interviewed']

/**
 * "Đặt lịch phỏng vấn" from the calendar: pick one of your applications still under
 * review (search by candidate or job), then the interview form opens for it.
 */
export default function SchedulePicker({ onPick, onClose }) {
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query.trim())
  const params = { q: deferred || undefined, page_size: 8 }
  const result = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
  })
  const rows = (result.data?.results || []).filter((item) => OPEN_STATUSES.includes(item.status) && !item.candidate_blocked)

  return (
    <Dialog
      open
      size="lg"
      title={m.interview_pick_title()}
      description={m.interview_pick_hint()}
      onClose={onClose}
      footer={<Button onClick={onClose}>{m.interview_close()}</Button>}
    >
      <div className="flex flex-col gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder={m.interview_pick_search()} aria-label={m.interview_pick_search()} />
        {result.isLoading && <SkeletonText lines={3} />}
        <div className="flex flex-col gap-2" aria-busy={result.isFetching}>
          {rows.map((application) => (
            <ChoiceCard
              key={application.public_id}
              title={application.candidate_name || application.candidate_email}
              description={`${application.job_title} · ${RECRUITER_APPLICATION_STATUS_LABELS[application.status]}${application.next_interview ? ` · ${m.interview_has_schedule()}` : ''}`}
              onClick={() => onPick(application)}
            />
          ))}
        </div>
        {!result.isLoading && rows.length === 0 && <EmptyState compact title={m.interview_pick_empty()} />}
      </div>
    </Dialog>
  )
}
