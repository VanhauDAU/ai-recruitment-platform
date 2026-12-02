// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { employerJobStatus, isJobEditableUnderHold, isJobHeld, jobDisplayTitle } from './employer-job-status'

describe('employer job status', () => {
  it('maps the effective state to a label and tone', () => {
    expect(employerJobStatus({ effective_state: 'active' })).toEqual({ label: 'Đang tuyển', tone: 'success' })
    expect(employerJobStatus({ effective_state: 'weird', status: 'weird' }).tone).toBe('neutral')
  })

  it('reads holds and draft titles', () => {
    expect(isJobHeld({ visibility_hold: { editable: true } })).toBe(true)
    expect(isJobEditableUnderHold({ visibility_hold: { editable: false } })).toBe(false)
    expect(jobDisplayTitle({ title: '', status: 'draft' })).toMatch(/nháp/i)
  })
})
