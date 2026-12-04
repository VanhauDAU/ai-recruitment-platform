import { useMutation } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input, SkeletonText } from '@/shared/ui/core'
import { scorecardDefaults, scorecardPayload } from '../lib/scorecard'
import ScorecardFields from './ScorecardFields'

function ScorecardForm({ proxy, initial, save, onSaved }) {
  const form = useAppForm({ defaultValues: { ...scorecardDefaults(initial), reviewer_name: proxy?.reviewer_name || '' } })
  const mutation = useMutation({
    mutationFn: ({ reviewer_name: reviewerName, ...values }) => save(
      proxy ? { ...scorecardPayload(values), reviewer_name: reviewerName.trim() } : scorecardPayload(values),
    ),
    onSuccess: () => {
      toast.success(m.interview_review_saved())
      onSaved()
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
 * Phiếu chấm của chính người mở (`proxy` rỗng) hoặc HR nhập thay (`proxy` là `{}` khi thêm,
 * là phiếu cũ khi sửa). `save(payload)` gọi API của chặng (vòng hay Sàng lọc).
 */
export default function ScorecardDialog({ title, description, proxy = null, initial, loading = false, save, onSaved, onClose }) {
  return (
    <Dialog open size="md" onClose={onClose} title={title} description={description}>
      {loading
        ? <SkeletonText lines={6} />
        : (
          <ScorecardForm
            proxy={proxy}
            initial={proxy?.id ? proxy : proxy ? null : initial}
            save={save}
            onSaved={() => {
              onSaved?.()
              onClose()
            }}
          />
        )}
    </Dialog>
  )
}
