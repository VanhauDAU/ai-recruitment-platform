import { PlusIcon, XIcon } from 'lucide-react'
import { ReviewerEmailInput } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { parseNamedEmail } from '@/shared/lib/email-input'
import { Button, Checkbox, Field, IconButton, Input } from '@/shared/ui/core'
import HelpTip from '@/shared/ui/HelpTip'
import { BLANK_REVIEWER, MAX_REVIEWERS } from '../model/interview-form'

const EMAIL_ERRORS = {
  required: m.interview_reviewer_email_required,
  invalid: m.interview_invite_email_invalid,
  duplicate: m.review_invite_email_duplicate,
}

/** "Người chấm (email)" của form đặt lịch: mỗi người một link chấm riêng; gửi email mời chỉ khi
 * tick (mặc định không, link vẫn có trong file lịch xuất theo người chấm) (ADR-0045). */
export default function ReviewerFields({ rows, errors = [], onChange, notify = false, onNotifyChange }) {
  const update = (index, patch) => onChange(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)))
  const paste = (index) => (event) => {
    const contact = parseNamedEmail(event.clipboardData.getData('text'))
    if (!contact?.name) return
    event.preventDefault()
    update(index, { name: rows[index].name.trim() || contact.name, email: contact.email })
  }
  const emailError = (index) => {
    const error = errors[index]?.email
    if (!error) return ''
    if (!error.suggestion) return EMAIL_ERRORS[error]()
    return (
      <>
        {m.interview_reviewer_email_typo()}{' '}
        <Button variant="link" size="sm" onClick={() => update(index, { email: error.suggestion })}>{error.suggestion}</Button>?
      </>
    )
  }
  return (
    <div className="iv-reviewers" role="group" aria-label={m.interview_reviewers()}>
      <span className="ds-field__label">
        {m.interview_reviewers()}
        <HelpTip label={m.interview_reviewers_help_label()}>{m.interview_reviewers_hint()}</HelpTip>
      </span>
      {rows.map((row, index) => (
        <div key={index} className="iv-reviewers__row">
          <Field error={errors[index]?.name ? m.interview_reviewer_name_required() : ''}>
            <Input
              value={row.name}
              maxLength={120}
              aria-label={m.interview_reviewer_name({ index: index + 1 })}
              placeholder={m.interview_reviewer_name_placeholder()}
              onPaste={paste(index)}
              onChange={(event) => update(index, { name: event.target.value })}
            />
          </Field>
          <Field error={emailError(index)}>
            <ReviewerEmailInput
              value={row.email}
              type="email"
              aria-label={m.interview_reviewer_email({ index: index + 1 })}
              placeholder="email@congty.vn"
              onPaste={paste(index)}
              onChange={(email) => update(index, { email })}
              onPick={(contact) => update(index, { name: row.name.trim() || contact.name, email: contact.email })}
            />
          </Field>
          <IconButton size="sm" label={m.review_invite_remove_outsider({ index: index + 1 })} onClick={() => onChange(rows.filter((_, at) => at !== index))}>
            <XIcon aria-hidden />
          </IconButton>
        </div>
      ))}
      {rows.length < MAX_REVIEWERS ? (
        <Button size="sm" variant="ghost" className="iv-reviewers__add" icon={<PlusIcon aria-hidden />} onClick={() => onChange([...rows, BLANK_REVIEWER])}>
          {m.interview_reviewer_add()}
        </Button>
      ) : (
        <p className="iv-form__hint">{m.interview_reviewers_limit({ count: MAX_REVIEWERS })}</p>
      )}
      {rows.length > 0 && onNotifyChange && (
        <Checkbox checked={notify} onChange={onNotifyChange} description={notify ? m.review_invite_notify_pending_hint() : undefined}>
          {m.review_invite_notify()}
        </Checkbox>
      )}
    </div>
  )
}
