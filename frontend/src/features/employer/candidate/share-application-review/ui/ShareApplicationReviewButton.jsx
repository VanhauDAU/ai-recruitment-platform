import { CopyIcon, MailIcon, Share2Icon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Badge, Button, Dialog, EmptyState, FormField, Input, LinkButton, Select, SkeletonText, Textarea, Tooltip } from '@/shared/ui/core'
import useReviewLinks from '../model/use-review-links'

const EXPIRY_OPTIONS = [3, 7, 14, 30].map((days) => ({ value: days, label: m.employer_workspace_days({ count: days }) }))
const STATUS_BADGES = {
  active: ['success', m.employer_workspace_share_status_active()],
  expired: ['neutral', m.employer_workspace_share_status_expired()],
  revoked: ['danger', m.employer_workspace_share_status_revoked()],
}
const DEFAULTS = { reviewer_name: '', message: '', expires_in_days: 7 }

function mailtoLink({ url, candidateName, jobTitle }) {
  const subject = m.employer_workspace_share_mail_subject({ candidateName, jobTitle })
  const body = m.employer_workspace_share_mail_body({ jobTitle, url })
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

async function copy(url) {
  try {
    await navigator.clipboard.writeText(url)
    message.success(m.employer_workspace_share_copied())
  } catch {
    message.error(m.employer_workspace_share_copy_failed())
  }
}

/** Nội dung hộp thoại: tạo link mới (hiện một lần) và danh sách link đã tạo. */
function ShareDialogBody({ publicId, candidateName, jobTitle }) {
  const [created, setCreated] = useState(null)
  const form = useAppForm({ defaultValues: DEFAULTS })
  const { linksQuery, createMutation, revokeMutation } = useReviewLinks(publicId, { enabled: true })
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const links = linksQuery.data || []

  const create = form.handleSubmit(async (values) => {
    try {
      const result = await createMutation.mutateAsync({ ...values, reviewer_name: values.reviewer_name.trim() })
      setCreated(result)
      form.reset({ ...DEFAULTS, expires_in_days: values.expires_in_days })
    } catch (error) {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, m.employer_workspace_share_create_error()))
    }
  })

  function revoke(link) {
    requestConfirmation({
      title: m.employer_workspace_share_revoke_title(),
      description: m.employer_workspace_share_revoke_description({ name: link.reviewer_name }),
      confirmText: m.employer_workspace_share_revoke(),
      danger: true,
      onConfirm: () => revokeMutation.mutateAsync(link.public_id),
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-4" onSubmit={create}>
          <FormField
            name="reviewer_name"
            label={m.employer_workspace_share_recipient()}
            rules={{ validate: (value) => Boolean(value.trim()) || m.employer_workspace_share_recipient_required() }}
            required
          >
            <Input maxLength={120} placeholder={m.employer_workspace_share_recipient_placeholder()} />
          </FormField>
          <FormField name="message" label={m.employer_workspace_share_note()}>
            <Textarea maxLength={1000} rows={2} placeholder={m.employer_workspace_share_note_placeholder()} />
          </FormField>
          <FormField name="expires_in_days" label={m.employer_workspace_share_validity()}>
            <Select options={EXPIRY_OPTIONS} />
          </FormField>
          <Button type="submit" variant="primary" block loading={createMutation.isPending}>{m.employer_workspace_share_create()}</Button>
        </form>
      </FormProvider>

      {created && (
        <Alert tone="success" title={m.employer_workspace_share_link_for({ name: created.link.reviewer_name })}>
          <div className="mt-1 flex flex-col gap-2">
            <Input readOnly value={created.url} aria-label={m.employer_workspace_share_link_label()} onFocus={(event) => event.target.select()} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={<CopyIcon aria-hidden />} onClick={() => copy(created.url)}>{m.employer_workspace_share_copy_link()}</Button>
              <LinkButton size="sm" icon={<MailIcon aria-hidden />} href={mailtoLink({ url: created.url, candidateName, jobTitle })} target="_self">
                {m.employer_workspace_share_send_email()}
              </LinkButton>
            </div>
            <p className="m-0 text-xs text-fg-subtle">{m.employer_workspace_share_shown_once()}</p>
          </div>
        </Alert>
      )}

      <section aria-labelledby={`share-links-${publicId}`} className="flex flex-col gap-2">
        <h3 id={`share-links-${publicId}`} className="m-0 text-sm font-semibold">{m.employer_workspace_share_created_links()}</h3>
        {linksQuery.isPending && <SkeletonText lines={2} />}
        {!linksQuery.isPending && links.length === 0 && <EmptyState compact title={m.employer_workspace_share_no_invites()} />}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {links.map((link) => {
            const [tone, label] = STATUS_BADGES[link.status] || STATUS_BADGES.expired
            return (
              <li key={link.public_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold">{link.reviewer_name}</p>
                  <p className="m-0 mt-0.5 text-xs text-fg-subtle">
                    {m.employer_workspace_expires_on({ date: formatDateTime(link.expires_at) })} · {m.employer_workspace_share_open_count({ count: link.open_count })}
                    {link.has_review ? ` · ${m.employer_workspace_share_reviewed()}` : ''}
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge tone={tone}>{label}</Badge>
                  {link.status === 'active' && <Button size="sm" danger onClick={() => revoke(link)}>{m.employer_workspace_share_revoke()}</Button>}
                </span>
              </li>
            )
          })}
        </ul>
      </section>
      {confirmationModal}
    </div>
  )
}

/**
 * Mời người phụ trách (không cần tài khoản) đánh giá hồ sơ này qua link.
 * `sharesProfile`: CV tải lên, người nhận đọc hồ sơ trích xuất thay cho tệp gốc.
 * `disabledReason` giải thích vì sao hồ sơ không chia sẻ được.
 */
export default function ShareApplicationReviewButton({ publicId, candidateName, jobTitle, sharesProfile = false, disabledReason = '' }) {
  const [open, setOpen] = useState(false)
  const trigger = (
    <Button size="sm" icon={<Share2Icon aria-hidden />} disabled={!publicId || Boolean(disabledReason)} onClick={() => setOpen(true)}>
      {m.employer_workspace_share_invite()}
    </Button>
  )
  return (
    <>
      {disabledReason ? <Tooltip content={disabledReason}><span tabIndex={0} className="inline-flex">{trigger}</span></Tooltip> : trigger}
      <Dialog
        open={open}
        size="lg"
        onClose={() => setOpen(false)}
        title={m.employer_workspace_share_modal_title()}
        description={sharesProfile ? m.employer_workspace_share_intro_profile() : m.employer_workspace_share_intro()}
      >
        {open && <ShareDialogBody publicId={publicId} candidateName={candidateName} jobTitle={jobTitle} />}
      </Dialog>
    </>
  )
}
