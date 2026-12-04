import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys } from '@/entities/campaign/campaign'
import { jobKeys, saveEmployerJob } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { localDayKey, startOfDay } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Button, DatePicker, Dialog, Field } from '@/shared/ui/core'

/**
 * Sửa hạn nộp của một tin ngay trong chiến dịch, không phải mở trình sửa tin.
 * Chỉ hiện khi hạn nộp vượt ngày kết thúc và ngày đó chưa qua.
 */
export default function JobDeadlineFix({ campaignId, job, targetDate }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [deadline, setDeadline] = useState(targetDate)
  const [today] = useState(() => localDayKey(startOfDay(new Date())))
  const mutation = useMutation({
    mutationFn: () => saveEmployerJob({ deadline }, job.public_id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.launch(campaignId) })
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
      toast.success(m.employer_campaign_deadline_fix_saved())
      setOpen(false)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_campaign_deadline_fix_error())),
  })
  if (!targetDate || targetDate < today || !job.deadline || job.deadline <= targetDate) return null

  return (
    <>
      <Button size="sm" icon={<CalendarClock aria-hidden />} onClick={() => { setDeadline(targetDate); setOpen(true) }}>
        {m.employer_campaign_deadline_fix_open()}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!mutation.isPending}
        title={m.employer_campaign_deadline_fix_title()}
        footer={(
          <>
            <Button onClick={() => setOpen(false)} disabled={mutation.isPending}>{m.ui_cancel()}</Button>
            <Button variant="primary" loading={mutation.isPending} disabled={!deadline} onClick={() => mutation.mutate()}>
              {m.employer_campaign_deadline_fix_save()}
            </Button>
          </>
        )}
      >
        <Field label={job.title || m.employer_campaign_select_untitled()} description={m.employer_campaign_deadline_fix_hint({ date: formatDate(targetDate) })}>
          <DatePicker value={deadline} onChange={setDeadline} min={today} max={targetDate} />
        </Field>
      </Dialog>
    </>
  )
}
