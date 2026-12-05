import { useMemo, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Dialog, Field, Segmented, Select, Textarea } from '@/shared/ui/core'

const FOOTER = 'flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row'

function handoverOptions(members, sourceMemberId) {
  return members
    .filter((member) => member.can_receive_jobs && member.member_id !== sourceMemberId)
    .map((member) => ({
      value: member.member_id,
      isMe: Boolean(member.is_me),
      label: [member.display_name, member.role_label, member.position_title].filter(Boolean).join(' · '),
    }))
}

function defaultReceiver(options) {
  return options.find((item) => item.isMe)?.value || options[0]?.value || ''
}

function ResourceHandlingFields({ summary, options, resourceAction, onActionChange, target, onTargetChange }) {
  return (
    <div className="grid gap-3">
      <p className="m-0 text-sm text-fg-muted">
        {m.employer_company_member_remove_handover({ summary })} {m.employer_company_member_remove_handover_hint()}
      </p>
      <Field label={m.employer_company_resource_action_label()}>
        <Segmented
          block
          size="sm"
          value={resourceAction}
          onChange={onActionChange}
          options={[
            { value: 'handover', label: m.employer_company_resource_action_handover(), disabled: !options.length },
            { value: 'close_open', label: m.employer_company_resource_action_close() },
          ]}
        />
      </Field>
      {resourceAction === 'handover' ? (
        <Field
          label={m.employer_company_handover_select_label()}
          required
          description={options.length ? undefined : m.employer_company_handover_no_members()}
        >
          <Select
            value={target}
            onChange={onTargetChange}
            disabled={!options.length}
            placeholder={m.employer_company_handover_select_placeholder()}
            options={options}
          />
        </Field>
      ) : (
        <p className="m-0 text-xs text-fg-subtle">{m.employer_company_resource_action_close_hint()}</p>
      )}
    </div>
  )
}

function useKeyedChoice(key, defaultValue) {
  const [override, setOverride] = useState({ key: '', value: '' })
  const value = key && override.key === key ? override.value : defaultValue
  const setValue = (next) => setOverride({ key, value: next })
  const reset = () => setOverride({ key: '', value: '' })
  return [value, setValue, reset]
}

export function RemoveMemberDialog({ member, members = [], busy, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const options = useMemo(() => handoverOptions(members, member?.member_id), [members, member?.member_id])
  const fallback = defaultReceiver(options)
  const key = member?.member_id || ''
  const [resourceAction, setResourceAction, resetAction] = useKeyedChoice(key, fallback ? 'handover' : 'close_open')
  const [target, setTarget, resetTarget] = useKeyedChoice(key, fallback)
  const holds = Boolean(member && (member.job_count || member.open_campaign_count))

  const close = () => {
    setReason('')
    resetAction()
    resetTarget()
    onClose()
  }

  const missingReceiver = holds && resourceAction === 'handover' && !target

  return (
    <Dialog
      open={Boolean(member)}
      onClose={close}
      dismissible={!busy}
      title={member && m.employer_company_member_remove_title({ name: member.display_name })}
      description={m.employer_company_member_remove_description()}
      footer={(
        <div className={FOOTER}>
          <Button disabled={busy} onClick={close}>{m.employer_company_close()}</Button>
          <Button
            variant="primary"
            danger
            loading={busy}
            disabled={!reason.trim() || missingReceiver}
            onClick={() => onConfirm(
              member,
              reason.trim(),
              holds && resourceAction === 'handover' ? target : '',
              holds ? resourceAction : 'handover',
            ).then(close, () => {})}
          >
            {m.employer_company_member_remove()}
          </Button>
        </div>
      )}
    >
      <div className="grid gap-4">
        {holds && (
          <ResourceHandlingFields
            summary={[
              m.employer_company_handover_jobs({ count: member.job_count, active: member.active_job_count }),
              member.open_campaign_count && m.employer_company_handover_campaigns({ count: member.open_campaign_count }),
            ].filter(Boolean).join(', ')}
            options={options}
            resourceAction={resourceAction}
            onActionChange={setResourceAction}
            target={target}
            onTargetChange={setTarget}
          />
        )}
        <Field label={m.employer_company_member_remove_reason()} required>
          <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={m.employer_company_member_remove_reason_placeholder()} />
        </Field>
      </div>
    </Dialog>
  )
}

export function ApproveLeaveDialog({ request, members = [], busy, onConfirm, onClose }) {
  const options = useMemo(() => handoverOptions(members, request?.member_id), [members, request?.member_id])
  const fallback = defaultReceiver(options)
  const key = request?.public_id || ''
  const [resourceAction, setResourceAction, resetAction] = useKeyedChoice(key, fallback ? 'handover' : 'close_open')
  const [target, setTarget, resetTarget] = useKeyedChoice(key, fallback)
  const holds = Boolean(request && (request.job_count || request.open_campaign_count))

  const close = () => {
    resetAction()
    resetTarget()
    onClose()
  }

  const missingReceiver = holds && resourceAction === 'handover' && !target

  return (
    <Dialog
      open={Boolean(request)}
      onClose={close}
      dismissible={!busy}
      title={request && m.employer_company_leave_approve_title({ name: request.requester_name })}
      footer={(
        <div className={FOOTER}>
          <Button disabled={busy} onClick={close}>{m.employer_company_close()}</Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={missingReceiver}
            onClick={() => onConfirm(request, {
              resourceAction: holds ? resourceAction : 'handover',
              handoverTo: holds && resourceAction === 'handover' ? target : '',
            }).then(close, () => {})}
          >
            {m.employer_company_leave_approve()}
          </Button>
        </div>
      )}
    >
      {holds ? (
        <ResourceHandlingFields
          summary={[
            m.employer_company_handover_jobs({ count: request.job_count, active: request.active_job_count }),
            request.open_campaign_count && m.employer_company_handover_campaigns({ count: request.open_campaign_count }),
          ].filter(Boolean).join(', ')}
          options={options}
          resourceAction={resourceAction}
          onActionChange={setResourceAction}
          target={target}
          onTargetChange={setTarget}
        />
      ) : (
        <p className="m-0 text-sm text-fg-muted">
          {request && m.employer_company_leave_approve_simple_desc({ name: request.requester_name })}
        </p>
      )}
    </Dialog>
  )
}

export function HandoverDialog({ source, members, busy, onConfirm, onClose }) {
  const options = useMemo(() => handoverOptions(members, source?.member_id), [members, source?.member_id])
  const [target, setTarget, resetTarget] = useKeyedChoice(source?.member_id || '', defaultReceiver(options))

  const summary = source && [
    m.employer_company_handover_jobs({ count: source.job_count, active: source.active_job_count }),
    source.unanswered_application_count && m.employer_company_handover_unanswered({ count: source.unanswered_application_count }),
    source.open_campaign_count && m.employer_company_handover_campaigns({ count: source.open_campaign_count }),
  ].filter(Boolean).join(', ')
  const close = () => {
    resetTarget()
    onClose()
  }

  return (
    <Dialog
      open={Boolean(source)}
      onClose={close}
      dismissible={!busy}
      title={source && m.employer_company_handover_title({ name: source.display_name })}
      footer={(
        <div className={FOOTER}>
          <Button disabled={busy} onClick={close}>{m.employer_company_close()}</Button>
          <Button variant="primary" loading={busy} disabled={!target} onClick={() => onConfirm(source, target).then(close, () => {})}>
            {m.employer_company_handover_ok()}
          </Button>
        </div>
      )}
    >
      <div className="grid gap-4">
        <Alert tone="info" title={m.employer_company_handover_summary({ summary })}>{m.employer_company_handover_description()}</Alert>
        <Field
          label={m.employer_company_handover_select_label()}
          description={options.length ? undefined : m.employer_company_handover_no_members()}
        >
          <Select
            value={target}
            onChange={setTarget}
            disabled={!options.length}
            placeholder={m.employer_company_handover_select_placeholder()}
            options={options}
          />
        </Field>
      </div>
    </Dialog>
  )
}
