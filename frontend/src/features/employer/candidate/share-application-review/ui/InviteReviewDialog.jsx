import { useQuery } from '@tanstack/react-query'
import { CopyIcon, MailIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { copyReviewLink } from '@/entities/application/application'
import { getInterviewers, getInterviews, interviewKeys, interviewRoundLabel } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import {
  Alert, Button, Checkbox, Combobox, Dialog, FormField, IconButton, LinkButton, Select, Textarea,
} from '@/shared/ui/core'
import { addressName, draftInviteMessage } from '../model/invite-message'
import { BLANK_OUTSIDER, colleagueByEmail } from '../model/outsiders'
import useReviewLinks from '../model/use-review-links'
import OutsiderFields from './OutsiderFields'
import './invite-review.css'

const APPLICATION = 'application'
const EXPIRY_OPTIONS = [3, 7, 14, 30].map((days) => ({ value: days, label: m.employer_workspace_days({ count: days }) }))
const DEFAULTS = { target: APPLICATION, colleagues: [], outside: false, outsiders: [BLANK_OUTSIDER], message: '', expires_in_days: 7 }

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
 * người nhận là đồng nghiệp trên ProCV (nhận thông báo) và/hoặc người ngoài (mỗi dòng một
 * người, email hoặc tự gửi link). Mỗi người một link cá nhân: đọc CV gốc + hồ sơ trích xuất,
 * gửi phiếu. Người đã mời, nhắc và thu hồi nằm ở "Chi tiết" từng chặng: có `onSent(stage)`
 * (`'screening'` hoặc mã vòng) thì gửi xong nơi dùng mở luôn chi tiết đó, không thì hiện
 * kết quả ngay trong hộp thoại.
 */
export default function InviteReviewDialog({ publicId, candidateName = '', jobTitle = '', defaultRound = '', onSent, onClose }) {
  const rounds = useRounds(publicId)
  const links = useReviewLinks(publicId, { enabled: false })
  const [sent, setSent] = useState(null)
  const colleaguesQuery = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 5 * 60_000 })
  const form = useAppForm({ defaultValues: { ...DEFAULTS, target: defaultRound || APPLICATION } })
  const [target, outside, colleagues, outsiders, message] = useWatch({
    control: form.control,
    name: ['target', 'outside', 'colleagues', 'outsiders', 'message'],
  })
  // Lời nhắn tự soạn lại theo người nhận/mục đánh giá cho đến khi người dùng tự sửa.
  const [messageEdited, setMessageEdited] = useState(false)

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
  const people = colleaguesQuery.data || []
  const colleagueOptions = people
    .filter((person) => !attending.has(person.public_id))
    .map((person) => ({
      value: person.public_id,
      label: person.name,
      description: [person.position, person.email].filter(Boolean).join(' · ') || undefined,
    }))

  const byId = new Map(people.map((person) => [person.public_id, person]))
  const names = [
    ...colleagues.map((id) => addressName(byId.get(id)?.name, { colleague: true })),
    ...(outside ? outsiders.filter((row) => row.name.trim()).map((row) => addressName(row.name)) : []),
  ]
  const recipientCount = names.length
  const draft = draftInviteMessage({
    names,
    candidateName,
    jobTitle,
    round: round?.label,
    roundTime: round ? formatDateTime(round.starts_at) : '',
  })
  useEffect(() => {
    if (!messageEdited) form.setValue('message', draft)
  }, [draft, messageEdited, form])

  function inviteAsColleague(colleagueId) {
    form.setValue('colleagues', [...new Set([...form.getValues('colleagues'), colleagueId])])
    form.clearErrors('colleagues')
  }

  const submit = form.handleSubmit(async (values) => {
    const others = values.outside
      ? values.outsiders.map((row) => ({ name: row.name.trim(), email: row.email.trim() })).filter((row) => row.name)
      : []
    if (!values.colleagues.length && !others.length) {
      form.setError('colleagues', { message: m.review_invite_pick() })
      return
    }
    // Người phỏng vấn của vòng chấm ngay trong ProCV, không mời bằng link.
    const interviewer = values.outside
      ? values.outsiders.findIndex((row) => attending.has(colleagueByEmail(people, row.email)?.public_id))
      : -1
    if (interviewer >= 0) {
      const person = colleagueByEmail(people, values.outsiders[interviewer].email)
      form.setError(`outsiders.${interviewer}.email`, { message: m.review_invite_email_interviewer({ name: person.name }) })
      return
    }
    try {
      const result = await links.createMutation.mutateAsync({
        colleagues: values.colleagues,
        outsiders: others,
        message: values.message.trim(),
        ...(round ? { interview: round.public_id } : { expires_in_days: values.expires_in_days }),
      })
      if (onSent) {
        toast.success(m.review_invite_done({ count: result.results.length }))
        onSent(round ? round.public_id : 'screening')
        return
      }
      setSent(result.results)
      form.reset({ ...DEFAULTS, target: values.target, expires_in_days: values.expires_in_days })
      setMessageEdited(false)
    } catch (error) {
      // Lỗi chung của danh sách người ngoài (trùng email, quá số người) không có ô để hiện.
      const applied = applyServerErrors(form, error)
      if (!applied.length || applied.includes('outsiders')) toast.error(getApiErrorMessage(error, m.employer_workspace_share_create_error()))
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
          {outside && <OutsiderFields people={people} attending={attending} onUseColleague={inviteAsColleague} />}
          <FormField
            name="message"
            label={m.employer_workspace_share_note()}
            description={messageEdited && message !== draft ? (
              <Button variant="link" size="sm" onClick={() => setMessageEdited(false)}>{m.review_invite_message_restore()}</Button>
            ) : recipientCount > 1 ? m.review_invite_message_each() : m.review_invite_message_auto()}
          >
            {({ fieldState: _state, onChange, ...field }) => (
              <Textarea
                {...field}
                maxLength={1000}
                rows={3}
                placeholder={m.employer_workspace_share_note_placeholder()}
                onChange={(event) => {
                  setMessageEdited(true)
                  onChange(event)
                }}
              />
            )}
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
