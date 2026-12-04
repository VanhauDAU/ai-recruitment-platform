import { PlusIcon, XIcon } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { Button, FormField, IconButton, Input } from '@/shared/ui/core'
import { emailDomain, isEmail, parseNamedEmail, suggestEmailDomain } from '../model/invite-email'
import { BLANK_OUTSIDER, colleagueByEmail, filledOutsider, MAX_OUTSIDERS } from '../model/outsiders'

/**
 * Người ngoài ProCV, mỗi dòng một người (tên + email tùy chọn), "+ Thêm người" để mời nhiều
 * người trong một lần gửi. Dòng trống thêm vào bị bỏ qua (không báo lỗi); dòng đầu chỉ bắt nhập
 * tên khi chưa có ai. Email trùng một đồng nghiệp thì gợi ý mời như đồng nghiệp
 * (`onUseColleague`), dòng đó được bỏ đi (dòng duy nhất thì tắt luôn mục người ngoài).
 */
export default function OutsiderFields({ people, attending, onUseColleague }) {
  const { control, getValues, setValue, clearErrors } = useFormContext()
  const { fields, append, remove } = useFieldArray({ control, name: 'outsiders' })
  const rows = useWatch({ control, name: 'outsiders' }) || []
  const companyDomains = [...new Set(people.map((person) => emailDomain(person.email)).filter(Boolean))]

  /** Dán `Tên <email>` (chép từ hộp thư) vào ô tên hoặc ô email: tách ra điền cả hai. */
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

  function inviteAsColleague(index, person) {
    onUseColleague(person.public_id)
    if (fields.length > 1) {
      remove(index)
      return
    }
    setValue('outsiders', [BLANK_OUTSIDER])
    setValue('outside', false)
  }

  return (
    <div className="ir-outsiders">
      {/* Khung dòng cao tối đa ~3 người, cuộn riêng: thêm người không đẩy dài cả hộp thoại. */}
      <div className="ir-outsiders__list">
        {fields.map((field, index) => {
          const email = rows[index]?.email || ''
          const colleague = colleagueByEmail(people, email)
          const interviewing = Boolean(colleague && attending.has(colleague.public_id))
          const suggestion = !colleague && isEmail(email) ? suggestEmailDomain(email, companyDomains) : ''
          const first = index === 0
          return (
            <div key={field.id} className="ir-outsiders__row" data-first={first || undefined}>
              <FormField
                name={`outsiders.${index}.name`}
                label={first ? m.employer_workspace_share_recipient() : undefined}
                required={first}
                rules={{
                  validate: (value, values) => !values.outside || Boolean(value.trim())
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
                    if (!values.outside || !typed) return true
                    if (!isEmail(typed)) return m.interview_invite_email_invalid()
                    const twice = values.outsiders.some((row, other) => other !== index && row.email.trim().toLowerCase() === typed)
                    return !twice || m.review_invite_email_duplicate()
                  },
                }}
                description={colleague ? (
                  interviewing ? m.review_invite_email_interviewer({ name: colleague.name }) : (
                    <>
                      {m.review_invite_email_colleague({ name: colleague.name })}{' '}
                      <Button variant="link" size="sm" onClick={() => inviteAsColleague(index, colleague)}>{m.review_invite_email_use_colleague()}</Button>
                    </>
                  )
                ) : suggestion ? (
                  <>
                    {m.review_invite_email_suggest()}{' '}
                    <Button variant="link" size="sm" onClick={() => setValue(`outsiders.${index}.email`, suggestion, { shouldValidate: true })}>
                      {suggestion}
                    </Button>?
                  </>
                ) : undefined}
              >
                <Input
                  type="email"
                  maxLength={254}
                  autoComplete="off"
                  aria-label={first ? undefined : `${m.interview_invite_email()} ${index + 1}`}
                  placeholder={first ? undefined : m.review_invite_email_placeholder()}
                  onPaste={pasteContact(index)}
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
