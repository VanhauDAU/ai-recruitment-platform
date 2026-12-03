import {
  decideAdminCompanyDomainClaim,
  DOMAIN_REVIEW_REASONS,
  getAdminCompanyDomainClaimImpact,
} from '@/entities/company/admin-employer-verification'
import { domainClaimStatusPresentation } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ImpactFacts from '@/shared/ui/confirm-action/ImpactFacts'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import useImpactConfirmation from '@/shared/ui/confirm-action/use-impact-confirmation'
import { ACTION_COPY } from '../model/domain-review-options'

/** Duyệt / từ chối / thu hồi xác minh tên miền: xem tác động đã ký rồi xác nhận kèm lý do. */
export default function DomainReviewDialog({ review, onClose, onDone }) {
  const form = useAppForm({ defaultValues: { reason: '' } })
  const copy = ACTION_COPY[review?.action] || {}
  const impactState = useImpactConfirmation({
    open: Boolean(review),
    previewKey: review ? `${review.claim.public_id}:${review.action}` : '',
    preview: (values) => getAdminCompanyDomainClaimImpact(review.claim.public_id, review.action, values?.reason || ''),
    confirm: (impact, values) => decideAdminCompanyDomainClaim(
      review.claim.public_id,
      { action: review.action, reason: values.reason.trim(), impactToken: impact.impact_token },
    ),
  })
  const close = () => {
    if (impactState.submitting) return
    form.reset()
    onClose()
  }
  const submit = async (values) => {
    try {
      if (!(await impactState.submit(values))) return
      form.reset()
      await onDone()
    } catch (error) {
      if (!applyServerErrors(form, error, { fields: ['reason'] }).length) {
        message.error(getApiErrorMessage(error, 'Không thể áp dụng quyết định.'))
      }
    }
  }
  const impact = impactState.impact

  return (
    <ActionDialog
      form={form}
      loading={impactState.submitting}
      onCancel={close}
      onSubmit={submit}
      open={Boolean(review)}
      submitLabel={copy.confirm}
      target={review && `${review.claim.domain} · ${review.claim.company_name}`}
      title={copy.title}
      tone={copy.danger ? 'danger' : 'default'}
    >
      <ImpactFacts
        changed={impactState.changed}
        error={impactState.error}
        facts={impact ? [
          { label: 'Tên miền', value: impact.domain },
          { label: 'Trạng thái hiện tại', value: domainClaimStatusPresentation({ status: impact.status }).label || impact.status },
        ] : []}
        loading={impactState.loading}
        onRetry={impactState.reload}
      />
      <ReasonField
        label="Lý do quyết định"
        maxLength={1000}
        minLength={10}
        presets={DOMAIN_REVIEW_REASONS[review?.action] || []}
      />
    </ActionDialog>
  )
}
