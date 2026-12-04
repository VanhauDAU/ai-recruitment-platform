import { useQuery } from '@tanstack/react-query'
import { CopyIcon, MailIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { copyReviewLink } from '@/entities/application/application'
import { getInterviewers, getInterviews, interviewKeys, interviewRoundLabel } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import {
  Alert, Button, Checkbox, Combobox, Dialog, FormField, IconButton, Input, LinkButton, Select, Textarea,
} from '@/shared/ui/core'
import useReviewLinks from '../model/use-review-links'

const APPLICATION = 'application'
const EXPIRY_OPTIONS = [3, 7, 14, 30].map((days) => ({ value: days, label: m.employer_workspace_days({ count: days }) }))
const DEFAULTS = { target: APPLICATION, colleagues: [], outside: false, reviewer_name: '', email: '', message: '', expires_in_days: 7 }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function mailtoLink({ url, candidateName, jobTitle }) {
  const subject = m.employer_workspace_share_mail_subject({ candidateName, jobTitle })
  const body = m.employer_workspace_share_mail_body({ jobTitle, url })
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** Các vòng của hồ sơ theo thứ tự, kèm nhãn "Vòng N" (cùng cache với tab Phỏng vấn). */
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

/** Kết quả một lần mời: ai đã được báo, link của người ngoài không có email để tự gửi. */
function Sent({ results, candidateName, jobTitle }) {
  return (
    <Alert tone="success" title={m.review_invite_done({ count: results.length })}>
      <ul className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0">
        {results.map(({ link, url }) => {
          const notified = link.recipient || link.email
          return (
            <li key={link.public_id} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="min-w-0">
                <strong className="font-semibold">{link.reviewer_name}</strong>
                <span className="text-fg-subtle"> · {link.recipient ? m.review_invite_notified() : link.email ? m.interview_invite_emailed({ email: link.email }) : m.review_invite_send_yourself()}</span>
              </span>
              <span className="flex items-center gap-1">
                <IconButton size="sm" label={m.employer_workspace_share_copy_link()} onClick={() => copyReviewLink(url)}><CopyIcon aria-hidden /></IconButton>
                {!notified && (
                  <LinkButton size="sm" variant="ghost" icon={<MailIcon aria-hidden />} href={mailtoLink({ url, candidateName, jobTitle })} target="_self">
                    {m.employer_workspace_share_send_email()}
                  </LinkButton>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </Alert>
  )
}

/**
 * Một hộp thoại "Mời đánh giá" (ADR-0043): đánh giá cho Hồ sơ (sàng lọc CV) hay một vòng;
 * người nhận là đồng nghiệp trên ProCV (nhận thông báo) và/hoặc một người ngoài (email hoặc
 * tự gửi link). Mỗi người một link cá nhân: đọc CV gốc + hồ sơ trích xuất, gửi phiếu
 * (link vòng nhận phiếu sau buổi). Người đã mời, nhắc và thu hồi nằm ở "Chi tiết" từng chặng.
 */
export default function InviteReviewDialog({ publicId, candidateName = '', jobTitle = '', defaultRound = '', onClose }) {
  const rounds = useRounds(publicId)
  const links = useReviewLinks(publicId, { enabled: false })
  const [sent, setSent] = useState(null)
  const colleaguesQuery = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 5 * 60_000 })
  const form = useAppForm({ defaultValues: { ...DEFAULTS, target: defaultRound || APPLICATION } })
  const [target, outside] = useWatch({ control: form.control, name: ['target', 'outside'] })

  const invitable = rounds.filter((round) => round.actions?.invite_reviewers)
  const round = invitable.find((item) => item.public_id === target) || null
  // Vòng chọn sẵn chưa tải xong vẫn giữ nhãn, tránh ô chọn trống.
  const roundOptions = invitable.map((item) => ({ value: item.public_id, label: `${item.label} · ${formatDateTime(item.starts_at)}` }))
  const targetOptions = [
    { value: APPLICATION, label: m.employer_workspace_share_for_application() },
    ...(roundOptions.length || !defaultRound ? roundOptions : [{ value: defaultRound, label: m.interview_title() }]),
  ]
  // Người phỏng vấn của vòng đã chấm ngay trong ProCV.
  const attending = new Set((round?.interviewers || []).map((person) => person.public_id))
  const colleagueOptions = (colleaguesQuery.data || [])
    .filter((person) => !attending.has(person.public_id))
    .map((person) => ({
      value: person.public_id,
      label: person.name,
      description: [person.position, person.email].filter(Boolean).join(' · ') || undefined,
    }))

  const submit = form.handleSubmit(async (values) => {
    const name = values.outside ? values.reviewer_name.trim() : ''
    if (!values.colleagues.length && !name) {
      form.setError('colleagues', { message: m.review_invite_pick() })
      return
    }
    try {
      const result = await links.createMutation.mutateAsync({
        colleagues: values.colleagues,
        reviewer_name: name,
        email: name ? values.email.trim() : '',
        message: values.message.trim(),
        ...(round ? { interview: round.public_id } : { expires_in_days: values.expires_in_days }),
      })
      setSent(result.results)
      form.reset({ ...DEFAULTS, target: values.target, expires_in_days: values.expires_in_days })
    } catch (error) {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.employer_workspace_share_create_error()))
    }
  })

  return (
    <Dialog
      open
      size="md"
      onClose={onClose}
      title={m.employer_workspace_share_invite()}
      description={[candidateName, jobTitle].filter(Boolean).join(' · ')}
    >
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
          {targetOptions.length > 1 && (
            <FormField name="target" label={m.employer_workspace_share_for()}>
              <Select options={targetOptions} />
            </FormField>
          )}
          <FormField name="colleagues" label={m.review_invite_colleagues()} description={m.review_invite_colleagues_hint()}>
            <Combobox
              multiple
              options={colleagueOptions}
              loading={colleaguesQuery.isPending}
              placeholder={m.review_invite_colleagues_placeholder()}
              emptyText={m.interview_invite_colleagues_empty()}
            />
          </FormField>
          <FormField name="outside" valueProp="checked">
            <Checkbox>{m.review_invite_outside()}</Checkbox>
          </FormField>
          {outside && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                name="reviewer_name"
                label={m.employer_workspace_share_recipient()}
                rules={{ validate: (value) => !outside || Boolean(value.trim()) || m.employer_workspace_share_recipient_required() }}
                required
              >
                <Input maxLength={120} placeholder={m.employer_workspace_share_recipient_placeholder()} />
              </FormField>
              <FormField
                name="email"
                label={m.interview_invite_email()}
                optional
                rules={{ validate: (value) => !value.trim() || EMAIL.test(value.trim()) || m.interview_invite_email_invalid() }}
              >
                <Input type="email" maxLength={254} autoComplete="off" />
              </FormField>
            </div>
          )}
          <FormField name="message" label={m.employer_workspace_share_note()}>
            <Textarea maxLength={1000} rows={2} placeholder={m.employer_workspace_share_note_placeholder()} />
          </FormField>
          {!round && (
            <FormField name="expires_in_days" label={m.employer_workspace_share_validity()}>
              <Select options={EXPIRY_OPTIONS} />
            </FormField>
          )}
          <p className="m-0 text-xs text-fg-subtle">{round ? m.interview_invite_outside_hint() : m.employer_workspace_share_intro()}</p>
          <Button type="submit" variant="primary" block loading={links.createMutation.isPending}>{m.review_invite_send()}</Button>
        </form>
      </FormProvider>
      {sent && <div className="mt-3"><Sent results={sent} candidateName={candidateName} jobTitle={jobTitle} /></div>}
    </Dialog>
  )
}
