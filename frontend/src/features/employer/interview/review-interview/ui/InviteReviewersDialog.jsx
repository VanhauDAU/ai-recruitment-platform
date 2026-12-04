import { useMutation, useQuery } from '@tanstack/react-query'
import { CopyIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { addInterviewEvaluators, createRoundReviewLink, getInterviewers, interviewKeys } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, CheckboxGroup, Dialog, EmptyState, Field, FormField, Input, Segmented, SkeletonText, Textarea } from '@/shared/ui/core'
import { useRefreshRound } from '../model/use-round-reviews'

const LINK_DEFAULTS = { reviewer_name: '', email: '', message: '' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function copy(url) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success(m.employer_workspace_share_copied())
  } catch {
    toast.error(m.employer_workspace_share_copy_failed())
  }
}

/** Đồng nghiệp cùng công ty chưa ở trong vòng; người chưa đủ điều kiện xem hồ sơ hiện mờ. */
function Colleagues({ interview, onDone }) {
  const refresh = useRefreshRound(interview)
  const [selected, setSelected] = useState([])
  const query = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 5 * 60_000 })
  const members = new Set([...(interview.interviewers || []), ...(interview.evaluators || [])].map((person) => person.public_id))
  const options = (query.data || [])
    .filter((person) => !members.has(person.public_id))
    .map((person) => ({
      value: person.public_id,
      label: person.name,
      disabled: !person.eligible,
      description: person.eligible ? undefined : m.interview_form_interviewer_blocked(),
    }))
  const invite = useMutation({
    mutationFn: () => addInterviewEvaluators(interview.public_id, selected),
    onSuccess: () => {
      refresh()
      toast.success(m.interview_invite_sent({ count: selected.length }))
      onDone()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_invite_failed())),
  })
  if (query.isPending) return <SkeletonText lines={3} />
  if (!options.length) return <EmptyState compact title={m.interview_invite_colleagues_empty()} />
  return (
    <div className="flex flex-col gap-4">
      <Field group label={m.interview_invite_colleagues()} description={m.interview_invite_colleagues_hint()}>
        <CheckboxGroup options={options} value={selected} onChange={setSelected} />
      </Field>
      <Button variant="primary" block disabled={!selected.length} loading={invite.isPending} onClick={() => invite.mutate()}>
        {m.interview_invite_send()}
      </Button>
    </div>
  )
}

/** Link chấm gắn vòng cho người không có tài khoản; link thô chỉ hiện một lần. */
function OutsideLink({ interview }) {
  const refresh = useRefreshRound(interview)
  const [created, setCreated] = useState(null)
  const form = useAppForm({ defaultValues: LINK_DEFAULTS })
  const create = useMutation({
    mutationFn: (values) => createRoundReviewLink(interview.public_id, values),
    onSuccess: (result, values) => {
      setCreated(result)
      form.reset(LINK_DEFAULTS)
      refresh()
      if (values.email) toast.success(m.interview_invite_emailed({ email: values.email }))
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.interview_invite_failed()))
    },
  })
  const submit = form.handleSubmit((values) => create.mutate({
    reviewer_name: values.reviewer_name.trim(),
    email: values.email.trim(),
    message: values.message.trim(),
  }))
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm text-fg-muted">{m.interview_invite_outside_hint()}</p>
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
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
            description={m.interview_invite_email_hint()}
            rules={{ validate: (value) => !value.trim() || EMAIL.test(value.trim()) || m.interview_invite_email_invalid() }}
          >
            <Input type="email" maxLength={254} autoComplete="off" />
          </FormField>
          <FormField name="message" label={m.employer_workspace_share_note()}>
            <Textarea maxLength={1000} rows={2} placeholder={m.employer_workspace_share_note_placeholder()} />
          </FormField>
          <Button type="submit" variant="primary" block loading={create.isPending}>{m.interview_invite_create_link()}</Button>
        </form>
      </FormProvider>
      {created && (
        <Alert tone="success" title={m.employer_workspace_share_link_for({ name: created.link.reviewer_name })}>
          <div className="mt-1 flex flex-col gap-2">
            <Input readOnly value={created.url} aria-label={m.employer_workspace_share_link_label()} onFocus={(event) => event.target.select()} />
            <Button size="sm" className="self-start" icon={<CopyIcon aria-hidden />} onClick={() => copy(created.url)}>
              {m.employer_workspace_share_copy_link()}
            </Button>
            <p className="m-0 text-xs text-fg-subtle">{m.employer_workspace_share_shown_once()}</p>
          </div>
        </Alert>
      )}
    </div>
  )
}

/** "Mời đánh giá": đồng nghiệp trên ProCV hoặc người ngoài qua link gắn vòng. */
export default function InviteReviewersDialog({ interview, roundLabel, onClose }) {
  const [target, setTarget] = useState('colleagues')
  return (
    <Dialog open size="md" onClose={onClose} title={m.interview_invite_title({ round: roundLabel })}>
      <div className="flex flex-col gap-4">
        <Segmented
          block
          value={target}
          onChange={setTarget}
          options={[
            { value: 'colleagues', label: m.interview_invite_colleagues() },
            { value: 'outside', label: m.interview_invite_outside() },
          ]}
        />
        {target === 'colleagues' ? <Colleagues interview={interview} onDone={onClose} /> : <OutsideLink interview={interview} />}
      </div>
    </Dialog>
  )
}
