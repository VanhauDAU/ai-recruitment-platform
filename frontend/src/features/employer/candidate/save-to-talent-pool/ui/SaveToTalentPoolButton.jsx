import { useMutation, useQueryClient } from '@tanstack/react-query'
import { StarIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { addToTalentPool, applicationKeys } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Combobox, Dialog, FormField, Textarea } from '@/shared/ui/core'

const MAX_TAGS = 5

function SaveForm({ id, application, candidateName, onDone, onPendingChange }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: { tags: [], note: '' } })
  const mutation = useMutation({
    mutationFn: (values) => addToTalentPool({ application_public_id: application.public_id, tags: values.tags, note: values.note.trim() }),
    onMutate: () => onPendingChange(true),
    onSettled: () => onPendingChange(false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.all })
      onDone()
      message.success(m.employer_workspace_pool_saved({ name: candidateName }))
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, m.employer_workspace_pool_save_error()))
    },
  })
  return (
    <FormProvider {...form}>
      <form id={id} noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <FormField
          name="tags"
          label={m.employer_workspace_pool_tags()}
          optional
          rules={{ validate: (value) => value.length <= MAX_TAGS || m.employer_workspace_pool_tags_max({ count: MAX_TAGS }) }}
        >
          <Combobox multiple creatable placeholder={m.employer_workspace_pool_tags_placeholder()} />
        </FormField>
        <FormField name="note" label={m.employer_workspace_app_internal_note()} optional>
          <Textarea rows={3} maxLength={2000} placeholder={m.employer_workspace_pool_note_placeholder()} />
        </FormField>
      </form>
    </FormProvider>
  )
}

/**
 * Giữ ứng viên cho các vị trí sau; ứng viên được báo và có thể rút. Các prop còn lại
 * (variant, block…) đi vào nút.
 */
export default function SaveToTalentPoolButton({ application, candidateName, ...buttonProps }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const formId = useId()

  if (application.in_talent_pool) {
    return (
      <Button icon={<StarIcon aria-hidden className="fill-current text-warning" />} disabled {...buttonProps}>
        {m.employer_workspace_pool_in_pool()}
      </Button>
    )
  }
  return (
    <>
      <Button icon={<StarIcon aria-hidden />} onClick={() => setOpen(true)} {...buttonProps}>{m.employer_workspace_pool_save()}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!pending}
        title={m.employer_workspace_pool_save_title({ name: candidateName })}
        description={m.employer_workspace_pool_save_intro()}
        footer={(
          <>
            <Button disabled={pending} onClick={() => setOpen(false)}>{m.ui_close()}</Button>
            <Button type="submit" form={formId} variant="primary" loading={pending}>{m.employer_workspace_pool_save()}</Button>
          </>
        )}
      >
        {open && (
          <SaveForm id={formId} application={application} candidateName={candidateName} onDone={() => setOpen(false)} onPendingChange={setPending} />
        )}
      </Dialog>
    </>
  )
}
