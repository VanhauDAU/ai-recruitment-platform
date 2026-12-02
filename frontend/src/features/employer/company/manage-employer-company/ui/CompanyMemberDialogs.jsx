import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Dialog, Field, Select, Textarea } from '@/shared/ui/core'

const FOOTER = 'flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row'

/** Gỡ thành viên kèm lý do; `onConfirm(member, reason)` trả Promise, lỗi thì giữ hộp thoại để thử lại. */
export function RemoveMemberDialog({ member, busy, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const close = () => {
    setReason('')
    onClose()
  }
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
            disabled={!reason.trim()}
            onClick={() => onConfirm(member, reason.trim()).then(close, () => {})}
          >
            {m.employer_company_member_remove()}
          </Button>
        </div>
      )}
    >
      <Field label={m.employer_company_member_remove_reason()} required>
        <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={m.employer_company_member_remove_reason_placeholder()} />
      </Field>
    </Dialog>
  )
}

/** Giao toàn bộ tin và chiến dịch (kèm hồ sơ) của một người cho thành viên đã xác thực. */
export function HandoverDialog({ source, members, busy, onConfirm, onClose }) {
  const [target, setTarget] = useState(null)
  const candidates = members.filter((member) => member.can_receive_jobs && member.member_id !== source?.member_id)
  const summary = source && [
    m.employer_company_handover_jobs({ count: source.job_count, active: source.active_job_count }),
    source.unanswered_application_count && m.employer_company_handover_unanswered({ count: source.unanswered_application_count }),
    source.open_campaign_count && m.employer_company_handover_campaigns({ count: source.open_campaign_count }),
  ].filter(Boolean).join(', ')
  const close = () => {
    setTarget(null)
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
          description={candidates.length ? undefined : m.employer_company_handover_no_members()}
        >
          <Select
            value={target}
            onChange={setTarget}
            disabled={!candidates.length}
            placeholder={m.employer_company_handover_select_placeholder()}
            options={candidates.map((member) => ({
              value: member.member_id,
              label: [member.display_name, member.role_label, member.position_title].filter(Boolean).join(' · '),
            }))}
          />
        </Field>
      </div>
    </Dialog>
  )
}
