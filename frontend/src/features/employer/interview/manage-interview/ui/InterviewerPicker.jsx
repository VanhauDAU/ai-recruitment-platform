import { useQuery } from '@tanstack/react-query'
import { ChevronDownIcon, UsersIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { getInterviewers, interviewKeys } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { Field } from '@/shared/ui/core'
import HelpTip from '@/shared/ui/HelpTip'

/**
 * Đồng nghiệp cùng công ty có tài khoản ProCV cùng dự buổi: mặc định một dòng tóm tắt người
 * đã chọn, bấm thì mở danh sách gọn (cuộn trong khung, không đẩy vỡ hộp thoại).
 */
export default function InterviewerPicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const query = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 60_000 })
  const colleagues = query.data || []
  if (!query.isLoading && !colleagues.length) return null
  const toggle = (publicId) => onChange(value.includes(publicId) ? value.filter((item) => item !== publicId) : [...value, publicId])
  const chosen = colleagues.filter((person) => value.includes(person.public_id)).map((person) => person.name)
  return (
    <Field
      group
      label={(
        <>
          {m.interview_form_interviewers()}
          <HelpTip label={m.interview_form_interviewers_help_label()}>{m.interview_form_interviewers_hint()}</HelpTip>
        </>
      )}
    >
      <button
        type="button"
        className="ds-control iv-pick"
        aria-expanded={open}
        aria-controls={listId}
        disabled={query.isLoading}
        onClick={() => setOpen(!open)}
      >
        <UsersIcon aria-hidden className="iv-pick__icon" />
        <span className="iv-pick__value" data-empty={!chosen.length || undefined}>
          {chosen.length ? chosen.join(', ') : m.interview_form_interviewers_pick({ count: colleagues.length })}
        </span>
        {chosen.length > 0 && <span className="iv-pick__count">{chosen.length}</span>}
        <ChevronDownIcon aria-hidden className="iv-pick__chevron" />
      </button>
      {open && (
        <div id={listId} className="iv-pick__panel">
          <ul className="iv-pick__list">
            {colleagues.map((person) => (
              <li key={person.public_id}>
                <label
                  className="iv-pick__row"
                  data-blocked={!person.eligible || undefined}
                  title={person.eligible ? person.email : m.interview_form_interviewer_blocked()}
                >
                  <input
                    type="checkbox"
                    aria-label={person.name}
                    checked={value.includes(person.public_id)}
                    disabled={!person.eligible && !value.includes(person.public_id)}
                    onChange={() => toggle(person.public_id)}
                  />
                  <strong>{person.name}</strong>
                  <small>
                    {person.eligible
                      ? [person.position, person.email].filter(Boolean).join(' · ')
                      : m.interview_form_interviewer_blocked_short()}
                  </small>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Field>
  )
}
