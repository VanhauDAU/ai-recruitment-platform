import { SearchOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { applicationKeys, getRecruiterApplicationPage, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { Button, Dialog } from '@/shared/ui/connect-kit'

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
    <Dialog open className="ic-picker" title={m.interview_pick_title()} onClose={onClose} footer={<Button onClick={onClose}>{m.interview_close()}</Button>}>
      <p className="pc-dialog__hint">{m.interview_pick_hint()}</p>
      <label className="pc-search">
        <SearchOutlined className="pc-search__icon" aria-hidden />
        <input
          type="search"
          className="pc-search__input"
          value={query}
          placeholder={m.interview_pick_search()}
          aria-label={m.interview_pick_search()}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="pc-choices" aria-busy={result.isFetching}>
        {rows.map((application) => (
          <button key={application.public_id} type="button" className="pc-choice ic-picker__item" onClick={() => onPick(application)}>
            <span className="pc-choice__text">
              <span className="pc-choice__title">{application.candidate_name || application.candidate_email}</span>
              <span className="pc-choice__meta">
                {application.job_title} · {RECRUITER_APPLICATION_STATUS_LABELS[application.status]}
                {application.next_interview ? ` · ${m.interview_has_schedule()}` : ''}
              </span>
            </span>
          </button>
        ))}
        {!result.isLoading && rows.length === 0 && <p className="ic-picker__empty">{m.interview_pick_empty()}</p>}
      </div>
    </Dialog>
  )
}
