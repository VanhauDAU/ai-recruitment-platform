import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { applicationKeys, getRecruiterApplicationPage, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Button, ChoiceCard, Dialog, EmptyState, SearchInput, SkeletonText } from '@/shared/ui/core'

// Nhóm `open` của API: hồ sơ chưa có kết quả (đã nộp, đã xem, phù hợp, phỏng vấn) — lọc ở
// server để trang 8 dòng không rỗng khi các hồ sơ mới nhất đã có kết quả.
const OPEN_STATUSES = 'open'

/**
 * "Đặt lịch phỏng vấn" from the calendar: pick one of your applications still under
 * review (search by candidate or job), then the interview form opens for it. `dateLabel`
 * names the day picked on the month grid (the form opens on that day).
 */
export default function SchedulePicker({ dateLabel = '', onPick, onClose }) {
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query.trim())
  const params = { q: deferred || undefined, status: OPEN_STATUSES, page_size: 8 }
  const result = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
  })
  const rows = (result.data?.results || []).filter((item) => !item.candidate_blocked)

  return (
    <Dialog
      open
      size="lg"
      title={dateLabel ? m.interview_pick_title_on({ date: dateLabel }) : m.interview_pick_title()}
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
              description={[
                application.job_title,
                RECRUITER_APPLICATION_STATUS_LABELS[application.status],
                application.next_interview && m.interview_pick_has_round({ time: formatDateTime(application.next_interview.starts_at) }),
              ].filter(Boolean).join(' · ')}
              onClick={() => onPick(application)}
            />
          ))}
        </div>
        {!result.isLoading && rows.length === 0 && <EmptyState compact title={m.interview_pick_empty()} />}
      </div>
    </Dialog>
  )
}
