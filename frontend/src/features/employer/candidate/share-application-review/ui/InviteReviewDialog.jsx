import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CopyIcon, MailIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { addInterviewEvaluators, getInterviewers, getInterviews, interviewKeys, interviewRoundLabel } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import {
  Alert, Badge, Button, CheckboxGroup, Dialog, EmptyState, Field, FormField, Input, LinkButton, Segmented, Select, SkeletonText, Textarea,
} from '@/shared/ui/core'
import useReviewLinks from '../model/use-review-links'

const APPLICATION = 'application'
const EXPIRY_OPTIONS = [3, 7, 14, 30].map((days) => ({ value: days, label: m.employer_workspace_days({ count: days }) }))
const STATUS_BADGES = {
  active: ['success', m.employer_workspace_share_status_active()],
  expired: ['neutral', m.employer_workspace_share_status_expired()],
  revoked: ['danger', m.employer_workspace_share_status_revoked()],
}
const DEFAULTS = { reviewer_name: '', email: '', message: '', expires_in_days: 7 }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function copy(url) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success(m.employer_workspace_share_copied())
  } catch {
    toast.error(m.employer_workspace_share_copy_failed())
  }
}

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
  const rounds = items
    .filter((item) => item.status !== 'superseded')
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    .map((item, index) => ({ ...item, label: interviewRoundLabel(item, index + 1) }))
  return { query, rounds }
}

/** Người ngoài: link xem CV gốc + hồ sơ trích xuất; link thô hiện một lần. */
function OutsideForm({ round, candidateName, jobTitle, links }) {
  const [created, setCreated] = useState(null)
  const form = useAppForm({ defaultValues: DEFAULTS })
  const create = form.handleSubmit(async (values) => {
    const email = values.email.trim()
    try {
      const result = await links.createMutation.mutateAsync({
        reviewer_name: values.reviewer_name.trim(),
        email,
        message: values.message.trim(),
        ...(round ? { interview: round.public_id } : { expires_in_days: values.expires_in_days }),
      })
      setCreated({ ...result, email })
      form.reset({ ...DEFAULTS, expires_in_days: values.expires_in_days })
      if (email) toast.success(m.interview_invite_emailed({ email }))
    } catch (error) {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.employer_workspace_share_create_error()))
    }
  })

  return (
    <>
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-3" onSubmit={create}>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              name="reviewer_name"
              label={m.employer_workspace_share_recipient()}
              rules={{ validate: (value) => Boolean(value.trim()) || m.employer_workspace_share_recipient_required() }}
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
          <FormField name="message" label={m.employer_workspace_share_note()}>
            <Textarea maxLength={1000} rows={2} placeholder={m.employer_workspace_share_note_placeholder()} />
          </FormField>
          {!round && (
            <FormField name="expires_in_days" label={m.employer_workspace_share_validity()}>
              <Select options={EXPIRY_OPTIONS} />
            </FormField>
          )}
          <p className="m-0 text-xs text-fg-subtle">{round ? m.interview_invite_outside_hint() : m.employer_workspace_share_intro()}</p>
          <Button type="submit" variant="primary" block loading={links.createMutation.isPending}>{m.employer_workspace_share_create()}</Button>
        </form>
      </FormProvider>
      {created && (
        <Alert tone="success" title={m.employer_workspace_share_link_for({ name: created.link.reviewer_name })}>
          <div className="mt-1 flex flex-col gap-2">
            <Input readOnly value={created.url} aria-label={m.employer_workspace_share_link_label()} onFocus={(event) => event.target.select()} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={<CopyIcon aria-hidden />} onClick={() => copy(created.url)}>{m.employer_workspace_share_copy_link()}</Button>
              {!created.email && (
                <LinkButton size="sm" icon={<MailIcon aria-hidden />} href={mailtoLink({ url: created.url, candidateName, jobTitle })} target="_self">
                  {m.employer_workspace_share_send_email()}
                </LinkButton>
              )}
            </div>
            <p className="m-0 text-xs text-fg-subtle">{m.employer_workspace_share_shown_once()}</p>
          </div>
        </Alert>
      )}
    </>
  )
}

/** Đồng nghiệp cùng công ty chưa ở trong vòng; người chưa đủ điều kiện xem hồ sơ hiện mờ. */
function Colleagues({ round, onDone }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState([])
  const query = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 5 * 60_000 })
  const members = new Set([...(round.interviewers || []), ...(round.evaluators || [])].map((person) => person.public_id))
  const options = (query.data || [])
    .filter((person) => !members.has(person.public_id))
    .map((person) => ({
      value: person.public_id,
      label: person.name,
      disabled: !person.eligible,
      description: person.eligible
        ? [person.position, person.email].filter(Boolean).join(' · ') || undefined
        : m.interview_form_interviewer_blocked(),
    }))
  const invite = useMutation({
    mutationFn: () => addInterviewEvaluators(round.public_id, selected),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: interviewKeys.all })
      toast.success(m.interview_invite_sent({ count: selected.length }))
      onDone()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_invite_failed())),
  })
  if (query.isPending) return <SkeletonText lines={3} />
  if (!options.length) return <EmptyState compact title={m.interview_invite_colleagues_empty()} />
  return (
    <div className="flex flex-col gap-3">
      <Field group label={m.interview_invite_colleagues()} description={m.interview_invite_colleagues_hint()}>
        <CheckboxGroup options={options} value={selected} onChange={setSelected} />
      </Field>
      <Button variant="primary" block disabled={!selected.length} loading={invite.isPending} onClick={() => invite.mutate()}>
        {m.interview_invite_send()}
      </Button>
    </div>
  )
}

function InvitedRow({ name, tag, meta, status }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <p className="m-0 truncate text-sm font-medium">
          {name} <Badge tone="info" className="ml-1 align-middle">{tag}</Badge>
        </p>
        <p className="m-0 mt-0.5 text-xs text-fg-subtle">{meta}</p>
      </div>
      <span className="flex shrink-0 items-center gap-2">{status}</span>
    </li>
  )
}

/** "Đã mời": mọi link của hồ sơ (ghi rõ Hồ sơ hay vòng nào) và đồng nghiệp được mời chấm. */
function InvitedList({ publicId, rounds, links }) {
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const labels = Object.fromEntries(rounds.map((round) => [round.public_id, round.label]))
  const tagOf = (link) => (link.interview ? labels[link.interview] || link.round_name || m.interview_title() : m.employer_workspace_share_tag_application())
  const items = links.linksQuery.data || []
  const evaluators = rounds.flatMap((round) => (round.evaluators || []).map((person) => ({ ...person, round })))

  function revoke(link) {
    requestConfirmation({
      title: m.employer_workspace_share_revoke_title(),
      description: m.employer_workspace_share_revoke_description({ name: link.reviewer_name }),
      confirmText: m.employer_workspace_share_revoke(),
      danger: true,
      onConfirm: () => links.revokeMutation.mutateAsync(link.public_id),
    })
  }

  return (
    <section aria-labelledby={`invited-${publicId}`} className="flex flex-col gap-1 border-t border-line pt-3">
      <h3 id={`invited-${publicId}`} className="m-0 text-sm font-semibold">{m.employer_workspace_share_created_links()}</h3>
      {links.linksQuery.isPending && <SkeletonText lines={2} />}
      {!links.linksQuery.isPending && !items.length && !evaluators.length && <EmptyState compact title={m.employer_workspace_share_no_invites()} />}
      <ul className="m-0 list-none divide-y divide-line p-0">
        {evaluators.map((person) => (
          <InvitedRow
            key={`${person.round.public_id}-${person.public_id}`}
            name={person.name}
            tag={person.round.label}
            meta={[m.interview_access_evaluator(), person.position, person.email].filter(Boolean).join(' · ')}
          />
        ))}
        {items.map((link) => {
          const [tone, label] = STATUS_BADGES[link.status] || STATUS_BADGES.expired
          return (
            <InvitedRow
              key={link.public_id}
              name={link.reviewer_name}
              tag={tagOf(link)}
              meta={[
                link.email,
                m.employer_workspace_expires_on({ date: formatDateTime(link.expires_at) }),
                m.employer_workspace_share_open_count({ count: link.open_count }),
              ].filter(Boolean).join(' · ')}
              status={(
                <>
                  {link.has_review ? <Badge tone="success">{m.employer_workspace_share_reviewed()}</Badge> : <Badge tone={tone}>{label}</Badge>}
                  {link.status === 'active' && <Button size="sm" variant="ghost" danger onClick={() => revoke(link)}>{m.employer_workspace_share_revoke()}</Button>}
                </>
              )}
            />
          )
        })}
      </ul>
      {confirmationModal}
    </section>
  )
}

/**
 * Một hộp thoại "Mời đánh giá" cho cả hồ sơ: chọn đánh giá cho Hồ sơ (sàng lọc CV) hay
 * một vòng phỏng vấn, mời người ngoài qua link (xem CV gốc + hồ sơ trích xuất) hoặc —
 * khi chọn vòng — đồng nghiệp trên ProCV. `defaultRound` chọn sẵn vòng khi mở từ thẻ vòng.
 */
export default function InviteReviewDialog({ publicId, candidateName = '', jobTitle = '', defaultRound = '', onClose }) {
  const { rounds } = useRounds(publicId)
  const links = useReviewLinks(publicId, { enabled: true })
  const invitable = rounds.filter((round) => round.actions?.invite_reviewers)
  const [target, setTarget] = useState(defaultRound || APPLICATION)
  const [who, setWho] = useState('outside')
  const round = invitable.find((item) => item.public_id === target) || null
  const roundOptions = invitable.map((item) => ({ value: item.public_id, label: `${item.label} · ${formatDateTime(item.starts_at)}` }))
  // Vòng chọn sẵn chưa tải xong vẫn giữ nhãn, tránh ô chọn trống.
  const targetOptions = [
    { value: APPLICATION, label: m.employer_workspace_share_for_application() },
    ...(roundOptions.length || !defaultRound ? roundOptions : [{ value: defaultRound, label: m.interview_title() }]),
  ]

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={m.employer_workspace_share_invite()}
      description={[candidateName, jobTitle].filter(Boolean).join(' · ')}
    >
      <div className="flex flex-col gap-3">
        {targetOptions.length > 1 && (
          <Field label={m.employer_workspace_share_for()}>
            <Select
              options={targetOptions}
              value={target}
              onChange={(value) => {
                setTarget(value)
                if (value === APPLICATION) setWho('outside')
              }}
            />
          </Field>
        )}
        {round && (
          <Segmented
            block
            size="sm"
            value={who}
            onChange={setWho}
            options={[
              { value: 'outside', label: m.interview_invite_outside() },
              { value: 'colleagues', label: m.interview_invite_colleagues() },
            ]}
          />
        )}
        {round && who === 'colleagues'
          ? <Colleagues round={round} onDone={() => setWho('outside')} />
          : <OutsideForm key={target} round={round} candidateName={candidateName} jobTitle={jobTitle} links={links} />}
        <InvitedList publicId={publicId} rounds={rounds} links={links} />
      </div>
    </Dialog>
  )
}
