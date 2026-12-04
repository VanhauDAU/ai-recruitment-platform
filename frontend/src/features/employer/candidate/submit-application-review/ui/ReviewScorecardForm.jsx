import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import {
  applicationKeys,
  ScorecardFields,
  scorecardDefaults,
  scorecardPayload,
  submitPublicApplicationReview,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Alert, Button } from '@/shared/ui/core'

/** Phiếu chấm của người được mời đánh giá; gửi lại là cập nhật phiếu cũ. */
export default function ReviewScorecardForm({ token, review }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: scorecardDefaults(review) })
  const mutation = useMutation({
    mutationFn: (values) => submitPublicApplicationReview(token, values),
    onSuccess: (saved) => {
      queryClient.setQueryData(applicationKeys.publicReview(token), (current) => (
        current ? { ...current, review: saved } : current
      ))
      toast.success(m.employer_workspace_scorecard_sent())
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.employer_workspace_scorecard_send_error()))
    },
  })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(scorecardPayload(values)))}
      >
        {review && (
          <Alert tone="success" title={m.employer_workspace_scorecard_already_title()}>
            {m.employer_workspace_scorecard_already_description({ date: formatDateTime(review.updated_at) })}
          </Alert>
        )}
        <ScorecardFields />
        <Button type="submit" variant="primary" block loading={mutation.isPending}>
          {review ? m.employer_workspace_scorecard_update() : m.employer_workspace_scorecard_submit()}
        </Button>
      </form>
    </FormProvider>
  )
}
