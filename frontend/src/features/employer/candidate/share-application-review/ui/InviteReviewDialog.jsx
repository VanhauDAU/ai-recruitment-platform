import { useQuery } from '@tanstack/react-query'
import { CopyIcon, MailIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { copyReviewLink } from '@/entities/application/application'
import { getInterviews, interviewKeys, interviewRoundLabel } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Checkbox, Dialog, FormField, IconButton, LinkButton, Select, Textarea } from '@/shared/ui/core'
import HelpTip from '@/shared/ui/HelpTip'
import { BLANK_OUTSIDER } from '../model/outsiders'
import useReviewLinks from '../model/use-review-links'
import OutsiderFields from './OutsiderFields'
import './invite-review.css'

const APPLICATION = 'application'
const EXPIRY_OPTIONS = [3, 7, 14, 30].map((days) => ({ value: days, label: m.employer_workspace_days({ count: days }) }))
// Mặc định không gửi email: lưu người chấm để xuất file lịch một lần, tránh mail rải rác.
const DEFAULTS = { target: APPLICATION, outsiders: [BLANK_OUTSIDER], message: '', expires_in_days: 7, notify: false }

function mailtoLink({ url, candidateName, jobTitle }) {
  const subject = m.employer_workspace_share_mail_subject({ candidateName, jobTitle })
  const body = m.employer_workspace_share_mail_body({ jobTitle, url })
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function useRounds(publicId) {
  const query = useQuery({
    queryKey: interviewKeys.ofApplication(publicId),
    queryFn: () => getInterviews({ application: publicId }),
  })
  const items = Array.isArray(query.data) ? query.data : query.data?.results || []
  return items
    .filter((item) => item.status !== 'superseded')
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    .map((item, index) => ({ ...item, label: interviewRoundLabel(item, index + 1) }))
}

function ResendButton({ link, sendMutation }) {
  const [done, setDone] = useState(false)
  if (done) return <span className="text-xs text-fg-subtle">{m.review_invite_resent()}</span>
  const pending = sendMutation.isPending && sendMutation.variables === link.public_id
  return (
    <Button
      size="sm"
      variant="ghost"
      icon={<MailIcon aria-hidden />}
      loading={pending}
      disabled={sendMutation.isPending}
      onClick={() => sendMutation.mutate(link.public_id, {
        onSuccess: () => {
          setDone(true)
          toast.success(m.review_invite_resent_to({ name: link.reviewer_name }))
        },
        onError: (error) => toast.error(getApiErrorMessage(error, m.review_invite_resend_failed())),
      })}
    >
      {m.review_invite_resend_email()}
    </Button>
  )
}

function linkStatus({ link, created }, notified) {
  if (created === false) return m.review_invite_existing({ date: formatDateTime(link.created_at) })
  if (!link.email) return m.review_invite_send_yourself()
  if (!notified) return m.review_invite_saved_no_email()
  return link.email_pending ? m.review_invite_email_pending() : m.interview_invite_emailed()
}

/** Màn kết quả thay cho form: mỗi người một dòng (tên, tình trạng, sao chép / gửi link). */
function Sent({ results, notified, candidateName, jobTitle, sendMutation, onMore, onDone }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm font-semibold">{m.review_invite_done({ count: results.length })}</p>
      <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-lg border border-line p-0">
        {results.map((result) => {
          const { link, url, created } = result
          const emailed = Boolean(link.email) && notified && created !== false
          return (
            <li key={link.public_id} className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="flex min-w-0 flex-col">
                <strong className="truncate text-sm font-semibold">{link.reviewer_name}</strong>
                <span className="text-xs text-fg-subtle">{linkStatus(result, notified)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <IconButton size="sm" label={m.employer_workspace_share_copy_link()} onClick={() => copyReviewLink(url)}><CopyIcon aria-hidden /></IconButton>
                {link.email && !emailed && <ResendButton link={link} sendMutation={sendMutation} />}
                {!link.email && (
                  <LinkButton size="sm" variant="ghost" icon={<MailIcon aria-hidden />} href={mailtoLink({ url, candidateName, jobTitle })} target="_self">
                    {m.employer_workspace_share_send_email()}
                  </LinkButton>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" icon={<PlusIcon aria-hidden />} onClick={onMore}>{m.review_invite_more()}</Button>
        <Button variant="primary" onClick={onDone}>{m.review_invite_finish()}</Button>
      </div>
    </div>
  )
}

export default function InviteReviewDialog({ publicId, candidateName = '', jobTitle = '', defaultRound = '', onSent, onClose }) {
  const rounds = useRounds(publicId)
  const links = useReviewLinks(publicId, { enabled: false })
  const [sent, setSent] = useState(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const form = useAppForm({ defaultValues: { ...DEFAULTS, target: defaultRound || APPLICATION } })
  const [target, outsiders, notify] = useWatch({ control: form.control, name: ['target', 'outsiders', 'notify'] })

  const invitable = rounds.filter((round) => round.actions?.invite_reviewers)
  const round = invitable.find((item) => item.public_id === target) || null
  const roundOptions = invitable.map((item) => ({ value: item.public_id, label: `${item.label} · ${formatDateTime(item.starts_at)}` }))
  const targetOptions = [
    { value: APPLICATION, label: m.employer_workspace_share_for_application() },
    ...(roundOptions.length || !defaultRound ? roundOptions : [{ value: defaultRound, label: m.interview_title() }]),
  ]
  const anyEmail = outsiders.some((row) => row.email.trim())
  const sendsEmail = notify && anyEmail

  const submit = form.handleSubmit(async (values) => {
    const others = values.outsiders
      .map((row) => ({ name: row.name.trim(), email: row.email.trim().toLowerCase() }))
      .filter((row) => row.name)
    try {
      const result = await links.createMutation.mutateAsync({
        outsiders: others,
        message: values.message.trim(),
        notify: sendsEmail,
        ...(round ? { interview: round.public_id } : { expires_in_days: values.expires_in_days }),
      })
      const reused = result.results.some((item) => item.created === false)
      if (onSent && !reused && sendsEmail) {
        toast.success(m.review_invite_done({ count: result.results.length }))
        onSent(round ? round.public_id : 'screening')
        return
      }
      setSent({ results: result.results, notified: sendsEmail })
    } catch (error) {
      const applied = applyServerErrors(form, error)
      if (!applied.length || applied.includes('outsiders')) toast.error(getApiErrorMessage(error, m.employer_workspace_share_create_error()))
    }
  })

  const inviteMore = () => {
    form.reset({ ...DEFAULTS, target, expires_in_days: form.getValues('expires_in_days'), notify })
    setNoteOpen(false)
    setSent(null)
  }

  return (
    <Dialog
      open
      size="md"
      onClose={onClose}
      title={<>{m.employer_workspace_share_invite()}<HelpTip label={m.review_invite_help_label()}>{m.review_invite_help()}</HelpTip></>}
      description={[candidateName, jobTitle].filter(Boolean).join(' · ')}
    >
      {sent ? (
        <Sent
          results={sent.results}
          notified={sent.notified}
          candidateName={candidateName}
          jobTitle={jobTitle}
          sendMutation={links.sendMutation}
          onMore={inviteMore}
          onDone={onClose}
        />
      ) : (
        <FormProvider {...form}>
          <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
            {(targetOptions.length > 1 || !round) && (
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                {targetOptions.length > 1 && (
                  <FormField name="target" label={m.employer_workspace_share_for()}>
                    <Select options={targetOptions} />
                  </FormField>
                )}
                {!round && (
                  <FormField name="expires_in_days" label={m.employer_workspace_share_validity()}>
                    <Select options={EXPIRY_OPTIONS} />
                  </FormField>
                )}
              </div>
            )}
            <OutsiderFields />
            {anyEmail && (
              <FormField
                name="notify"
                valueProp="checked"
                description={notify && round && round.status !== 'accepted' ? m.review_invite_notify_pending_hint() : undefined}
              >
                <Checkbox>{m.review_invite_notify()}</Checkbox>
              </FormField>
            )}
            {noteOpen ? (
              <FormField name="message" label={m.employer_workspace_share_note()}>
                <Textarea maxLength={1000} rows={2} autoFocus placeholder={m.employer_workspace_share_note_placeholder()} />
              </FormField>
            ) : (
              <Button size="sm" variant="ghost" className="self-start" icon={<PlusIcon aria-hidden />} onClick={() => setNoteOpen(true)}>
                {m.review_invite_add_note()}
              </Button>
            )}
            <Button type="submit" variant="primary" block loading={links.createMutation.isPending}>
              {sendsEmail ? m.review_invite_send() : m.review_invite_save()}
            </Button>
          </form>
        </FormProvider>
      )}
    </Dialog>
  )
}
