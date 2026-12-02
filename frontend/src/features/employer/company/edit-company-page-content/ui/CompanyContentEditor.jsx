import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { CompanyUpdateRequestBadge, employerCompanyPageKeys } from '@/entities/company/employer-company-page'
import { changeEmployerCompanyUpdateRequestLifecycle, employerProfileKeys } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Alert, Button } from '@/shared/ui/core'
import { isDirectPublish } from '../model/content-form'
import { BenefitsCard, OfficesCard } from './ListContentCards'
import { GalleryCard, HeroCard, RichTextCard, SocialLinksCard, VideoCard } from './TextContentCards'

// Khối không còn khoá nào trong yêu cầu cập nhật.
const SETTLED_STATUSES = new Set(['published', 'empty'])

function WithdrawRequest({ request }) {
  const queryClient = useQueryClient()
  const withdraw = useMutation({
    // Hợp đồng workspace chưa trả `lock_version` của yêu cầu; gửi khi có.
    mutationFn: () => changeEmployerCompanyUpdateRequestLifecycle(
      request.public_id,
      'withdraw',
      request.lock_version === undefined ? {} : { lock_version: request.lock_version },
    ),
    onSuccess: () => {
      message.success(m.employer_company_request_withdrawn())
      queryClient.invalidateQueries({ queryKey: employerCompanyPageKeys.page })
      queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyUpdateRequests })
    },
  })
  return (
    <ConfirmAction
      danger
      title={m.employer_company_request_withdraw_title()}
      description={m.employer_company_request_withdraw_description()}
      confirmText={m.employer_company_request_withdraw()}
      onConfirm={() => withdraw.mutateAsync()}
      onConfirmError={(error) => message.error(getApiErrorMessage(error, m.employer_company_request_withdraw_failed()))}
    >
      <Button size="sm" danger>{m.employer_company_request_withdraw()}</Button>
    </ConfirmAction>
  )
}

/**
 * Một thông báo duy nhất ở đầu tab: cách lưu (đăng ngay/duyệt trước), yêu cầu đang mở
 * (trạng thái, thời điểm gửi, nút rút), khối đang khoá và lý do chỉ được xem.
 */
function ContentNotice({ form, permissions, direct, inReview, lockedAny }) {
  const { request } = form
  const canEdit = permissions.can_edit_content
  const mode = direct ? m.employer_company_content_direct_hint() : m.employer_company_content_review_mode()
  const submittedAt = formatDateTime(request?.submitted_at, { fallback: '' })
  const lines = [
    request && (direct ? m.employer_company_request_direct_hint() : m.employer_company_request_review_hint()),
    request && canEdit && mode,
    lockedAny && (direct ? m.employer_company_content_locked_direct() : m.employer_company_content_locked_review()),
  ].filter(Boolean)
  const title = !canEdit
    ? permissions.blockers?.[0]?.message || m.employer_company_content_read_only()
    : request
      ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <CompanyUpdateRequestBadge status={request.status} />
          {submittedAt && m.employer_company_request_sent_at({ time: submittedAt })}
        </span>
      )
      : mode
  const alert = (
    <Alert
      tone={!canEdit ? 'neutral' : direct ? 'info' : 'warning'}
      title={title}
      action={request && canEdit && !inReview && <WithdrawRequest request={request} />}
    >
      {lines.length > 0 && lines.map((line) => <p key={line} className="m-0">{line}</p>)}
    </Alert>
  )
  return request ? <section aria-label={m.employer_company_request_region()}>{alert}</section> : alert
}

/**
 * Tab "Nội dung": mỗi nhóm nội dung là một thẻ lưu riêng. Mặc định lưu là đăng
 * ngay và quản trị viên hậu kiểm; khi công ty bị bật duyệt trước, mỗi thẻ gộp
 * vào yêu cầu cập nhật đang mở. `focusCard` (`{ id }`) cuộn tới thẻ được chọn
 * từ thước đo hoàn thiện.
 */
export default function CompanyContentEditor({ page, focusCard }) {
  const { content_form: form, permissions } = page
  const request = form.request
  const direct = isDirectPublish(form)
  const inReview = request?.status === 'in_review' || request?.editable === false
  const canEdit = permissions.can_edit_content
  // Đăng ngay: chỉ khối còn nằm trong yêu cầu đang thẩm định bị khoá.
  const isLocked = (card) => !canEdit || (inReview && (!direct || !SETTLED_STATUSES.has(form.section_status?.[card])))
  const lockedAny = canEdit && inReview && Object.keys(form.section_status || {}).some(isLocked)

  useEffect(() => {
    if (focusCard) document.getElementById(focusCard.id)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }, [focusCard])

  return (
    <div className="grid min-w-0 gap-4">
      <ContentNotice form={form} permissions={permissions} direct={direct} inReview={inReview} lockedAny={lockedAny} />
      <HeroCard page={page} readOnly={isLocked('hero')} />
      <RichTextCard page={page} card="about" readOnly={isLocked('about')} />
      <BenefitsCard page={page} readOnly={isLocked('benefits')} />
      <RichTextCard page={page} card="culture" readOnly={isLocked('culture')} />
      <GalleryCard page={page} readOnly={isLocked('gallery')} />
      <VideoCard page={page} readOnly={isLocked('video')} />
      <SocialLinksCard page={page} readOnly={isLocked('social_links')} />
      <OfficesCard page={page} readOnly={isLocked('offices')} />
    </div>
  )
}
