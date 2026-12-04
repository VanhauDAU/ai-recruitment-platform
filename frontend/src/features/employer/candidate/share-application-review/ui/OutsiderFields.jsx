import { PlusIcon, XIcon } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { ReviewerEmailInput } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { emailProblem, parseNamedEmail } from '@/shared/lib/email-input'
import { Button, FormField, IconButton, Input } from '@/shared/ui/core'
import { BLANK_OUTSIDER, filledOutsider, MAX_OUTSIDERS } from '../model/outsiders'

/** Người nhận link chấm: tên bắt buộc, email tùy chọn (trống thì tự gửi link); email gõ tay phải
 * đúng cấu trúc và không gõ nhầm đuôi phổ biến, như máy chủ kiểm (ADR-0045). */
export default function OutsiderFields() {
  const { control, getValues, setValue, clearErrors } = useFormContext()
  const { fields, append, remove } = useFieldArray({ control, name: 'outsiders' })
  const rows = useWatch({ control, name: 'outsiders' }) || []

  const pasteContact = (index) => (event) => {
    const contact = parseNamedEmail(event.clipboardData.getData('text'))
    const intoName = event.currentTarget.name.endsWith('.name')
    if (!contact || (!intoName && !contact.name)) return
    event.preventDefault()
    const name = `outsiders.${index}.name`
    if (contact.name && (intoName || !getValues(name).trim())) setValue(name, contact.name, { shouldDirty: true })
    setValue(`outsiders.${index}.email`, contact.email, { shouldDirty: true })
    clearErrors([name, `outsiders.${index}.email`])
  }

  function pickContact(index, contact) {
    const name = `outsiders.${index}.name`
    if (contact.name && !getValues(name).trim()) setValue(name, contact.name, { shouldDirty: true })
    clearErrors([name, `outsiders.${index}.email`])
  }

  const fixTypo = (index, suggestion) => (
    <>
      {m.interview_reviewer_email_typo()}{' '}
      <Button variant="link" size="sm" onClick={() => setValue(`outsiders.${index}.email`, suggestion, { shouldValidate: true })}>
        {suggestion}
      </Button>?
    </>
  )

  return (
    <div className="ir-outsiders">
      <div className="ir-outsiders__list">
        {fields.map((field, index) => {
          const problem = rows[index]?.email.trim() ? emailProblem(rows[index].email) : ''
          const suggestion = problem !== 'invalid' ? problem : ''
          const first = index === 0
          return (
            <div key={field.id} className="ir-outsiders__row" data-first={first || undefined}>
              <FormField
                name={`outsiders.${index}.name`}
                label={first ? m.employer_workspace_share_recipient() : undefined}
                required={first}
                rules={{
                  validate: (value, values) => Boolean(value.trim())
                    || (!filledOutsider(values.outsiders[index]) && (index > 0 || values.outsiders.some(filledOutsider)))
                    || m.employer_workspace_share_recipient_required(),
                }}
              >
                <Input
                  maxLength={120}
                  aria-label={first ? undefined : `${m.employer_workspace_share_recipient()} ${index + 1}`}
                  placeholder={m.employer_workspace_share_recipient_placeholder()}
                  onPaste={pasteContact(index)}
                />
              </FormField>
              <FormField
                name={`outsiders.${index}.email`}
                label={first ? m.interview_invite_email() : undefined}
                optional={first}
                rules={{
                  validate: (value, values) => {
                    const typed = value.trim().toLowerCase()
                    if (!typed) return true
                    const problem = emailProblem(typed)
                    if (problem === 'invalid') return m.interview_invite_email_invalid()
                    if (problem) return m.interview_reviewer_email_typo()
                    const twice = values.outsiders.some((row, other) => other !== index && row.email.trim().toLowerCase() === typed)
                    return !twice || m.review_invite_email_duplicate()
                  },
                }}
                description={suggestion ? fixTypo(index, suggestion) : undefined}
                renderError={(message) => (suggestion ? fixTypo(index, suggestion) : message)}
              >
                <ReviewerEmailInput
                  aria-label={first ? undefined : `${m.interview_invite_email()} ${index + 1}`}
                  placeholder={first ? undefined : m.review_invite_email_placeholder()}
                  onPaste={pasteContact(index)}
                  onPick={(contact) => pickContact(index, contact)}
                />
              </FormField>
              {fields.length > 1 && (
                <IconButton
                  size="sm"
                  className="ir-outsiders__remove"
                  label={m.review_invite_remove_outsider({ index: index + 1 })}
                  onClick={() => remove(index)}
                >
                  <XIcon aria-hidden />
                </IconButton>
              )}
            </div>
          )
        })}
      </div>
      {fields.length < MAX_OUTSIDERS ? (
        <Button size="sm" variant="ghost" className="ir-outsiders__add" icon={<PlusIcon aria-hidden />} onClick={() => append(BLANK_OUTSIDER)}>
          {m.review_invite_add_outsider()}
        </Button>
      ) : (
        <p className="ir-outsiders__limit">{m.review_invite_outsiders_limit({ count: MAX_OUTSIDERS })}</p>
      )}
    </div>
  )
}
