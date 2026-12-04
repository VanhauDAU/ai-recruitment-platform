import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { desiredPositionValidationError, toFormValues } from '@/features/main/job/configure-job-preferences'
import { INTERVIEW_STEPS, stepById } from './interview-script'

export const MIN_SAVING_MS = 2400

const LAST_INDEX = INTERVIEW_STEPS.length - 1

const STEP_VALIDATORS = {
  specialization: ({ desired_position_others: customPositions, desired_specialization_ids: ids }) => {
    return desiredPositionValidationError(ids, customPositions)
  },
  experience: ({ experience_level: level }) => (level ? '' : 'Vui lòng chọn kinh nghiệm.'),
  salary: ({ desired_salary_vnd: salary }) => {
    if (salary == null) return 'Vui lòng nhập mức lương mong muốn.'
    if (salary < 1) return 'Mức lương phải lớn hơn 0.'
    return ''
  },
  location: ({ preferred_province_ids: ids }) => (ids?.length ? '' : 'Vui lòng chọn ít nhất một tỉnh/thành.'),
  consent: () => '',
}

function stepError(step, values) {
  return STEP_VALIDATORS[step?.id]?.(values) ?? ''
}

export function useInterviewChat({ onSubmit, preference }) {
  const [values, setValues] = useState(() => toFormValues(preference))
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState('greeting')
  const [editing, setEditing] = useState(null)
  const [nagged, setNagged] = useState({})
  const [failure, setFailure] = useState(null)

  const snapshotRef = useRef(values)
  const aliveRef = useRef(true)
  useEffect(() => {
    aliveRef.current = true
    return () => { aliveRef.current = false }
  }, [])

  const step = editing
    ? stepById(editing)
    : (phase === 'retry' ? stepById(failure?.stepId) : INTERVIEW_STEPS[index])
  const answering = phase === 'asking' || phase === 'retry'

  const start = useCallback(() => setPhase('asking'), [])

  const setField = useCallback((name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
  }, [])

  const submit = useCallback(async (payload) => {
    setPhase('saving')
    setFailure(null)
    const startedAt = Date.now()
    const rejected = await onSubmit(payload)
    await new Promise((resolve) => {
      window.setTimeout(resolve, Math.max(0, MIN_SAVING_MS - (Date.now() - startedAt)))
    })
    if (!aliveRef.current) return
    if (!rejected) {
      setPhase('ready')
      return
    }
    const target = INTERVIEW_STEPS.find((item) => item.fields.includes(rejected.field))
    setFailure({ stepId: (target || INTERVIEW_STEPS[LAST_INDEX]).id, text: rejected.text })
    setPhase('retry')
  }, [onSubmit])

  const send = useCallback((patch) => {
    if (!step) return
    const next = patch ? { ...values, ...patch } : values
    if (patch) setValues(next)

    const error = stepError(step, next)
    if (error) {
      setNagged((current) => ({ ...current, [step.id]: step.retry || error }))
      return
    }
    if (editing) {
      setEditing(null)
      return
    }
    if (phase === 'retry') {
      submit(next)
      return
    }
    if (index < LAST_INDEX) {
      setIndex(index + 1)
      return
    }
    submit(next)
  }, [editing, index, phase, step, submit, values])

  const edit = useCallback((stepId) => {
    snapshotRef.current = values
    setEditing(stepId)
  }, [values])

  const cancelEdit = useCallback(() => {
    setValues(snapshotRef.current)
    setEditing(null)
  }, [])

  return useMemo(() => ({
    answering,
    cancelEdit,
    edit,
    editing,
    failure,
    index,
    nagged,
    phase,
    send,
    setField,
    start,
    step,
    total: INTERVIEW_STEPS.length,
    values,
  }), [answering, cancelEdit, edit, editing, failure, index, nagged, phase, send, setField, start, step, values])
}
