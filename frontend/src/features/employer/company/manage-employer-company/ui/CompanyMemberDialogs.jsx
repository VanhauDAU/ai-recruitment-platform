import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Dialog, Field, Select, Textarea } from '@/shared/ui/core'

const FOOTER = 'flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row'

/** Người có thể nhận bàn giao: thành viên đã xác thực, không bị giữ, khác người rời đi. */
function handoverOptions(members, source) {
  return members
    .filter((member) => member.can_receive_jobs && member.member_id !== source?.member_id)
    .map((member) => ({
      value: member.member_id,
      label: [member.display_name, member.role_label, member.position_title].filter(Boolean).join(' · '),
    }))
}

/**
 * Gỡ thành viên kèm lý do. Còn tin hoặc chiến dịch (mọi trạng thái — kèm hồ sơ, lịch phỏng
 * vấn, hội thoại) thì phải chọn người nhận bàn giao ngay ở đây (ADR-0043).
 * `onConfirm(member, reason, handoverTo)` trả Promise, lỗi thì giữ hộp thoại để thử lại.
 */
export function RemoveMemberDialog({ member, members = [], busy, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [target, setTarget] = useState(null)
  const holds = Boolean(member && (member.job_count || member.open_campaign_count))
  const options = handoverOptions(members, member)
  const close = () => {
    setReason('')
    setTarget(null)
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
            disabled={!reason.trim() || (holds && !target)}
            onClick={() => onConfirm(member, reason.trim(), holds ? target : '').then(close, () => {})}
          >
            {m.employer_company_member_remove()}
          </Button>
        </div>
      )}
    >
      <div className="grid gap-4">
        {holds && (
          <>
            <Alert
              tone="warning"
              title={m.employer_company_member_remove_handover({
                summary: [
                  m.employer_company_handover_jobs({ count: member.job_count, active: member.active_job_count }),
                  member.open_campaign_count && m.employer_company_handover_campaigns({ count: member.open_campaign_count }),
                ].filter(Boolean).join(', '),
              })}
            >
              {m.employer_company_member_remove_handover_hint()}
            </Alert>
            <Field
              label={m.employer_company_handover_select_label()}
              required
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
          </>
        )}
        <Field label={m.employer_company_member_remove_reason()} required>
          <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={m.employer_company_member_remove_reason_placeholder()} />
        </Field>
      </div>
    </Dialog>
  )
}

/** Giao toàn bộ tin và chiến dịch (kèm hồ sơ) của một người cho thành viên đã xác thực. */
export function HandoverDialog({ source, members, busy, onConfirm, onClose }) {
  const [target, setTarget] = useState(null)
  const options = handoverOptions(members, source)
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
