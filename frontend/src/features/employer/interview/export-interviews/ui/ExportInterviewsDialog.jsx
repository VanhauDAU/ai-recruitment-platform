import { useMutation, useQuery } from '@tanstack/react-query'
import { FileSpreadsheetIcon } from 'lucide-react'
import { FormProvider, useWatch } from 'react-hook-form'
import { exportInterviews, getInterviewers, interviewKeys } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Combobox, Dialog, FormField, Input, Segmented } from '@/shared/ui/core'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DEFAULTS = { send_to: 'none', recipient_user: '', recipient_name: '', recipient_email: '' }

/**
 * Xuất lịch phỏng vấn ra Excel theo bộ lọc đang xem (`params`: khoảng ngày, phạm vi, người,
 * trạng thái, từ khóa). Hai trang: lịch theo buổi và người đánh giá theo buổi. "Gửi cho"
 * (tùy chọn) tạo hoặc dùng lại link chấm ngắn của người nhận ở mỗi buổi mình tổ chức —
 * file gửi sếp biết hôm đó phỏng vấn ai, giờ nào, ở đâu và chấm ở link nào.
 */
export default function ExportInterviewsDialog({ params, periodLabel, count, onClose }) {
  const form = useAppForm({ defaultValues: DEFAULTS })
  const sendTo = useWatch({ control: form.control, name: 'send_to' })
  const colleagues = useQuery({
    queryKey: interviewKeys.interviewers(),
    queryFn: getInterviewers,
    staleTime: 5 * 60_000,
    enabled: sendTo === 'colleague',
  })
  const mutation = useMutation({
    mutationFn: (values) => exportInterviews({
      ...params,
      ...(values.send_to === 'colleague' ? { recipient_user: values.recipient_user } : {}),
      ...(values.send_to === 'outside'
        ? { recipient_name: values.recipient_name.trim(), recipient_email: values.recipient_email.trim() }
        : {}),
    }),
    onSuccess: (blob) => {
      triggerBlobDownload(blob, `lich-phong-van-${params.date_from}-${params.date_to}.xlsx`)
      toast.success(m.interview_export_done())
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.ui_data_export_failed()))
    },
  })

  return (
    <Dialog
      open
      size="md"
      onClose={onClose}
      title={m.interview_export_title()}
      description={m.interview_export_summary({ period: periodLabel, count })}
      footer={(
        <>
          <Button onClick={onClose}>{m.interview_close()}</Button>
          <Button
            variant="primary"
            icon={<FileSpreadsheetIcon aria-hidden />}
            loading={mutation.isPending}
            disabled={!count}
            onClick={form.handleSubmit((values) => mutation.mutate(values))}
          >
            {m.interview_export_download()}
          </Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-3" onSubmit={(event) => event.preventDefault()}>
          <p className="m-0 text-[13px] text-fg-muted">{m.interview_export_hint()}</p>
          <FormField name="send_to" label={m.interview_export_send_to()}>
            <Segmented
              block
              size="sm"
              options={[
                { value: 'none', label: m.interview_export_send_none() },
                { value: 'colleague', label: m.review_role_colleague_short() },
                { value: 'outside', label: m.review_role_outside_short() },
              ]}
            />
          </FormField>
          {sendTo === 'colleague' && (
            <FormField
              name="recipient_user"
              label={m.interview_export_colleague()}
              rules={{ validate: (value) => Boolean(value) || m.review_invite_pick() }}
              required
            >
              <Combobox
                loading={colleagues.isPending}
                placeholder={m.review_invite_colleagues_placeholder()}
                options={(colleagues.data || []).map((person) => ({
                  value: person.public_id,
                  label: person.name,
                  description: [person.position, person.email].filter(Boolean).join(' · ') || undefined,
                }))}
              />
            </FormField>
          )}
          {sendTo === 'outside' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                name="recipient_name"
                label={m.employer_workspace_share_recipient()}
                rules={{ validate: (value) => Boolean(value.trim()) || m.employer_workspace_share_recipient_required() }}
                required
              >
                <Input maxLength={120} placeholder={m.employer_workspace_share_recipient_placeholder()} />
              </FormField>
              <FormField
                name="recipient_email"
                label={m.interview_invite_email()}
                optional
                rules={{ validate: (value) => !value.trim() || EMAIL.test(value.trim()) || m.interview_invite_email_invalid() }}
              >
                <Input type="email" maxLength={254} autoComplete="off" />
              </FormField>
            </div>
          )}
          {sendTo !== 'none' && <p className="m-0 text-xs text-fg-subtle">{m.interview_export_links_hint()}</p>}
        </form>
      </FormProvider>
    </Dialog>
  )
}
