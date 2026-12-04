import { useMutation } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import { ScorecardFields, scorecardDefaults, scorecardPayload } from '@/entities/application/application'
import { saveMyInterviewReview, saveProxyInterviewReview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input, SkeletonText } from '@/shared/ui/core'
import { useRefreshRound, useRoundReviews } from '../model/use-round-reviews'

function ScorecardForm({ interview, proxy, initial, onDone }) {
  const refresh = useRefreshRound(interview)
  const form = useAppForm({ defaultValues: { ...scorecardDefaults(initial), reviewer_name: proxy?.reviewer_name || '' } })
  const mutation = useMutation({
    mutationFn: ({ reviewer_name: reviewerName, ...values }) => (proxy
      ? saveProxyInterviewReview(interview.public_id, { ...scorecardPayload(values), reviewer_name: reviewerName.trim() }, proxy.id)
      : saveMyInterviewReview(interview.public_id, scorecardPayload(values))),
    onSuccess: () => {
      refresh()
      toast.success(m.interview_review_saved())
      onDone()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.interview_review_save_failed()))
    },
  })
  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        {proxy && (
          <FormField
            name="reviewer_name"
            label={m.interview_review_proxy_name()}
            rules={{ validate: (value) => Boolean(value.trim()) || m.interview_review_proxy_name_required() }}
            required
          >
            <Input maxLength={120} placeholder={m.interview_review_proxy_name_placeholder()} />
          </FormField>
        )}
        <ScorecardFields />
        <Button type="submit" variant="primary" block loading={mutation.isPending}>
          {initial ? m.employer_workspace_scorecard_update() : m.employer_workspace_scorecard_submit()}
        </Button>
      </form>
    </FormProvider>
  )
}

/**
 * Phiếu chấm một vòng: của chính người mở (`proxy` rỗng) hoặc HR nhập thay
 * (`proxy` là `{}` khi thêm mới, là phiếu cũ khi sửa).
 */
export default function RoundReviewDialog({ interview, roundLabel, proxy = null, onClose }) {
  const board = useRoundReviews(interview.public_id, { enabled: !proxy })
  const loading = !proxy && board.isPending
  return (
    <Dialog
      open
      size="md"
      onClose={onClose}
      title={proxy ? m.interview_review_proxy_title({ round: roundLabel }) : m.interview_review_title({ round: roundLabel })}
      description={proxy ? m.interview_review_proxy_hint() : m.interview_review_description()}
    >
      {loading
        ? <SkeletonText lines={6} />
        : <ScorecardForm interview={interview} proxy={proxy} initial={proxy || board.data?.mine} onDone={onClose} />}
    </Dialog>
  )
}
