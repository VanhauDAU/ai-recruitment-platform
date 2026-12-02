import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import {
  applicationKeys,
  REVIEW_RECOMMENDATIONS,
  submitPublicApplicationReview,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, FormField, RadioGroup, Rating, Textarea } from '@/shared/ui/core'

/** Phiếu chấm của người được mời đánh giá; gửi lại là cập nhật phiếu cũ. */
export default function ReviewScorecardForm({ token, review }) {
  const queryClient = useQueryClient()
  const form = useAppForm({
    defaultValues: {
      recommendation: review?.recommendation || '',
      rating: review?.rating || 0,
      strengths: review?.strengths || '',
      concerns: review?.concerns || '',
    },
  })
  const mutation = useMutation({
    mutationFn: (values) => submitPublicApplicationReview(token, values),
    onSuccess: (saved) => {
      queryClient.setQueryData(applicationKeys.publicReview(token), (current) => (
        current ? { ...current, review: saved } : current
      ))
      message.success(m.employer_workspace_scorecard_sent())
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, m.employer_workspace_scorecard_send_error()))
    },
  })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate({ ...values, rating: values.rating || null }))}
      >
        {review && (
          <Alert tone="success" title={m.employer_workspace_scorecard_already_title()}>
            {m.employer_workspace_scorecard_already_description({ date: formatDateTime(review.updated_at) })}
          </Alert>
        )}
        <FormField
          name="recommendation"
          label={m.employer_workspace_scorecard_recommendation()}
          rules={{ required: m.employer_workspace_scorecard_recommendation_required() }}
          group
        >
          <RadioGroup direction="row" options={REVIEW_RECOMMENDATIONS} />
        </FormField>
        <FormField name="rating" label={m.employer_workspace_scorecard_fit()} group>
          {(field) => <Rating label={m.employer_workspace_scorecard_fit()} value={field.value} onChange={field.onChange} />}
        </FormField>
        <FormField name="strengths" label={m.employer_workspace_scorecard_strengths()}>
          <Textarea rows={3} maxLength={2000} showCount placeholder={m.employer_workspace_scorecard_strengths_placeholder()} />
        </FormField>
        <FormField name="concerns" label={m.employer_workspace_scorecard_concerns()}>
          <Textarea rows={3} maxLength={2000} showCount placeholder={m.employer_workspace_scorecard_concerns_placeholder()} />
        </FormField>
        <Button type="submit" variant="primary" block loading={mutation.isPending}>
          {review ? m.employer_workspace_scorecard_update() : m.employer_workspace_scorecard_submit()}
        </Button>
      </form>
    </FormProvider>
  )
}
