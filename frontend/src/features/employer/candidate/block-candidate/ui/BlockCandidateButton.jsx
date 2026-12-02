import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BanIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { applicationKeys, blockCandidate, CANDIDATE_BLOCK_REASONS } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Checkbox, Dialog, FormField, RadioGroup, Select, Textarea } from '@/shared/ui/core'

const DURATIONS = [
  { value: 30, label: m.employer_workspace_days({ count: 30 }) },
  { value: 90, label: m.employer_workspace_days({ count: 90 }) },
  { value: 180, label: m.employer_workspace_days({ count: 180 }) },
  { value: 0, label: m.employer_workspace_block_until_unblocked() },
]
const DEFAULTS = { reason: 'spam', note: '', duration_days: 90, reject_pending: false }

function BlockForm({ id, application, candidateName, onDone, onPendingChange }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: DEFAULTS })
  const mutation = useMutation({
    mutationFn: (values) => blockCandidate({
      application_public_id: application.public_id,
      reason: values.reason,
      note: values.note.trim(),
      duration_days: values.duration_days || null,
      reject_pending: values.reject_pending,
    }),
    onMutate: () => onPendingChange(true),
    onSettled: () => onPendingChange(false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.all })
      onDone()
      message.success(m.employer_workspace_block_success({ name: candidateName }))
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, m.employer_workspace_block_error()))
    },
  })
  return (
    <FormProvider {...form}>
      <form id={id} noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <FormField name="reason" label={m.employer_workspace_block_reason()} group>
          <RadioGroup options={CANDIDATE_BLOCK_REASONS} />
        </FormField>
        <FormField name="note" label={m.employer_workspace_block_note()} optional>
          <Textarea rows={2} maxLength={1000} />
        </FormField>
        <FormField name="duration_days" label={m.employer_workspace_block_duration()}>
          <Select options={DURATIONS} />
        </FormField>
        <FormField name="reject_pending" valueProp="checked">
          <Checkbox>{m.employer_workspace_block_reject_pending()}</Checkbox>
        </FormField>
      </form>
    </FormProvider>
  )
}

/** Chặn ứng viên ứng tuyển vào mọi tin của công ty. Các prop còn lại (variant, block…) đi vào nút. */
export default function BlockCandidateButton({ application, candidateName, label = m.employer_workspace_block_candidate(), ...buttonProps }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const formId = useId()
  return (
    <>
      <Button danger icon={<BanIcon aria-hidden />} aria-label={m.employer_workspace_block_candidate()} onClick={() => setOpen(true)} {...buttonProps}>{label}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!pending}
        title={m.employer_workspace_block_title({ name: candidateName })}
        description={m.employer_workspace_block_intro()}
        footer={(
          <>
            <Button disabled={pending} onClick={() => setOpen(false)}>{m.ui_close()}</Button>
            <Button type="submit" form={formId} variant="primary" danger loading={pending}>{m.employer_workspace_block_candidate()}</Button>
          </>
        )}
      >
        {open && (
          <BlockForm id={formId} application={application} candidateName={candidateName} onDone={() => setOpen(false)} onPendingChange={setPending} />
        )}
      </Dialog>
    </>
  )
}
