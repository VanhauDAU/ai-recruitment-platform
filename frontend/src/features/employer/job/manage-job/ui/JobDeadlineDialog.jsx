import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  deadlineBounds,
  extendEmployerJob,
  getJobPostingContext,
  jobKeys,
  reopenEmployerJob,
} from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Checkbox, DatePicker, Dialog, Field, parseDateKey } from '@/shared/ui/core'

const FORM_ID = 'job-deadline-form'
const FALLBACK_POLICY = { default_deadline_days: 30, max_deadline_days: 90, max_public_lifetime_days: 90 }

function DeadlineDialog({ job, action, onClose }) {
  const queryClient = useQueryClient()
  const contextQuery = useQuery({ queryKey: jobKeys.postingContext, queryFn: getJobPostingContext, enabled: Boolean(action) })
  const [deadline, setDeadline] = useState(job?.deadline?.slice(0, 10) || '')
  const [accepted, setAccepted] = useState(false)
  const [errors, setErrors] = useState({})
  const reopening = action === 'reopen'
  const commitment = contextQuery.data?.responsibility_statement
  const bounds = job ? deadlineBounds(job, action, contextQuery.data || FALLBACK_POLICY) : {}
  const save = useMutation({
    mutationFn: () => (reopening
      ? reopenEmployerJob(job.public_id, deadline, commitment.version)
      : extendEmployerJob(job.public_id, deadline)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.employerDetail(job.public_id) })
      queryClient.invalidateQueries({ queryKey: ['jobs', 'employer-list'] })
      message.success(m.employer_job_detail_deadline_updated())
      onClose()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_job_detail_deadline_update_failed()), { id: 'job-deadline-action-error' }),
  })

  function submit(event) {
    event.preventDefault()
    const next = {}
    if (!deadline) next.deadline = m.employer_job_form_deadline_required()
    else if (!reopening && job.deadline && deadline <= job.deadline.slice(0, 10)) next.deadline = m.employer_job_detail_extend_too_early()
    if (reopening && !accepted) next.commitment = m.employer_job_detail_reopen_commitment_required()
    setErrors(next)
    if (!Object.keys(next).length) save.mutate()
  }

  return (
    <Dialog
      open={Boolean(action && job)}
      onClose={onClose}
      dismissible={!save.isPending}
      title={reopening ? m.employer_job_lifecycle_reopen_title() : m.employer_job_lifecycle_extend_title()}
      footer={(
        <>
          <Button onClick={onClose} disabled={save.isPending}>{m.employer_job_form_cancel()}</Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={save.isPending} disabled={reopening && !commitment}>
            {reopening ? m.employer_job_header_reopen() : m.employer_job_list_extend()}
          </Button>
        </>
      )}
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="space-y-4">
        <Field
          label={m.employer_job_form_deadline()}
          required
          description={bounds.latest && m.employer_job_lifecycle_latest({ date: formatDate(parseDateKey(bounds.latest)) })}
          error={errors.deadline}
        >
          <DatePicker value={deadline} min={bounds.earliest} max={bounds.latest} onChange={setDeadline} />
        </Field>
        {reopening && (commitment ? (
          <Field error={errors.commitment}>
            <Checkbox checked={accepted} onChange={setAccepted}>{commitment.text}</Checkbox>
          </Field>
        ) : contextQuery.isError && <Alert tone="danger" title={m.employer_job_lifecycle_commitment_failed()} />)}
      </form>
    </Dialog>
  )
}

/**
 * Gia hạn tin đang hiển thị hoặc mở lại tin đã đóng. Mở lại công khai tin lần nữa nên cần
 * cam kết như khi đăng; gia hạn tin đang công khai thì không.
 */
export default function JobDeadlineDialog({ job, action, onClose }) {
  // Mỗi lần mở là một form mới: ngày gợi ý lấy lại từ hạn hiện tại.
  return <DeadlineDialog key={action && job ? `${action}-${job.public_id}` : 'closed'} job={job} action={action} onClose={onClose} />
}
