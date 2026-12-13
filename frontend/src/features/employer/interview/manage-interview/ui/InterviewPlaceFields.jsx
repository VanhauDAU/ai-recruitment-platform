import { INTERVIEW_MODES } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { Field, Input, Segmented } from '@/shared/ui/core'
import CreateMeetLinkButton from './CreateMeetLinkButton'

const ERROR_TEXT = {
  location: { required: m.interview_form_location_required },
  meetingUrl: { invalid: m.interview_form_meeting_url_invalid },
}

export default function InterviewPlaceFields({ values, errors, disabled = false, onChange }) {
  const errorOf = (key) => (errors[key] ? ERROR_TEXT[key][errors[key]]() : '')
  return (
    <div className="iv-form__place">
      <Field group label={m.interview_form_mode()} disabled={disabled}>
        <Segmented
          block
          value={values.mode}
          onChange={(value) => onChange('mode', value)}
          options={INTERVIEW_MODES.map(([value, label]) => ({ value, label: label(), disabled }))}
        />
      </Field>
      {values.mode === 'onsite' && (
        <Field label={m.interview_form_location()} error={errorOf('location')} required>
          <Input value={values.location} maxLength={255} onChange={(event) => onChange('location', event.target.value)} />
        </Field>
      )}
      {values.mode === 'online' && (
        <Field label={m.interview_form_meeting_url()} error={errorOf('meetingUrl')} required>
          <div className="iv-meet">
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              value={values.meetingUrl}
              maxLength={500}
              onChange={(event) => onChange('meetingUrl', event.target.value)}
            />
            <CreateMeetLinkButton onCreated={(url) => onChange('meetingUrl', url)} />
          </div>
        </Field>
      )}
    </div>
  )
}
