import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import {
  applicationKeys,
  replaceApplicationInPage,
  updateApplicationAssessment,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, FormField, Rating, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Ghi chú và chấm điểm nội bộ; gắn `key={public_id}` để làm mới theo từng hồ sơ. */
export default function ApplicationAssessmentSection({ application }) {
  const queryClient = useQueryClient()
  const form = useAppForm({
    defaultValues: { employer_rating: application.employer_rating || 0, employer_note: application.employer_note || '' },
  })
  const { isDirty } = form.formState
  useUnsavedChanges(isDirty)

  const saveMutation = useMutation({
    mutationFn: (values) => updateApplicationAssessment(application.public_id, {
      employer_note: values.employer_note,
      employer_rating: values.employer_rating || null,
    }),
    onSuccess: (updated) => {
      queryClient.setQueriesData(
        { queryKey: applicationKeys.recruiterLists() },
        (page) => replaceApplicationInPage(page, updated),
      )
      form.reset({ employer_rating: updated.employer_rating || 0, employer_note: updated.employer_note || '' })
      message.success(m.employer_workspace_app_assessment_saved())
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, m.employer_workspace_app_assessment_save_error()))
    },
  })

  return (
    <Panel title={m.employer_workspace_app_assessment_title()} description={m.employer_workspace_app_assessment_hint()}>
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}>
          <FormField name="employer_rating" label={m.employer_workspace_app_fit()} group>
            {(field) => <Rating label={m.employer_workspace_app_fit_rating()} value={field.value} onChange={field.onChange} />}
          </FormField>
          <FormField name="employer_note" label={m.employer_workspace_app_internal_note()}>
            <Textarea rows={4} maxLength={5000} showCount placeholder={m.employer_workspace_app_internal_note_placeholder()} />
          </FormField>
          <Button type="submit" variant="primary" block loading={saveMutation.isPending} disabled={!isDirty}>
            {m.employer_workspace_app_save_assessment()}
          </Button>
        </form>
      </FormProvider>
    </Panel>
  )
}
