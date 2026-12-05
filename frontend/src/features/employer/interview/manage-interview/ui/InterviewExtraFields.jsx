import { ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Field, Input, Textarea } from '@/shared/ui/core'

/** Tên vòng và hai ô ghi chú: không bắt buộc nên thu gọn, tự mở khi đã có nội dung. */
export default function InterviewExtraFields({ values, roundPlaceholder, onChange }) {
  const filled = [values.roundName, values.note, values.internalNote].filter((value) => value.trim()).length
  const [open, setOpen] = useState(filled > 0)
  const panelId = useId()
  const set = (key) => (event) => onChange(key, event.target.value)
  return (
    <div className="iv-extra">
      <button type="button" className="iv-extra__toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <ChevronDownIcon aria-hidden className="iv-extra__chevron" />
        {m.interview_form_extra()}
        {!open && filled > 0 && <span className="iv-pick__count">{filled}</span>}
      </button>
      {open && (
        <div id={panelId} className="iv-extra__panel">
          <Field label={m.interview_form_round()}>
            <Input value={values.roundName} maxLength={100} placeholder={roundPlaceholder} onChange={set('roundName')} />
          </Field>
          <Field label={m.interview_form_note()} optional>
            <Textarea value={values.note} maxLength={2000} rows={2} onChange={set('note')} placeholder={m.interview_form_note_hint()} />
          </Field>
          <Field label={m.interview_form_internal_note()} description={m.interview_form_internal_note_hint()} optional>
            <Textarea value={values.internalNote} maxLength={2000} rows={2} onChange={set('internalNote')} />
          </Field>
        </div>
      )}
    </div>
  )
}
