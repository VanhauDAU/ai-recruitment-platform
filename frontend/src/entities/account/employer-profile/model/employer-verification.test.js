import { describe, expect, it } from 'vitest'
import {
  hasVerificationFlowParam,
  resolveEmployerVerificationState,
  withVerificationFlowParam,
} from './employer-verification'

describe('employer verification state & flow helpers', () => {
  it('appends from=verify cleanly whether a query string exists or not', () => {
    expect(withVerificationFlowParam('/tuyendung/app/xac-thuc-so-dien-thoai')).toBe(
      '/tuyendung/app/xac-thuc-so-dien-thoai?from=verify',
    )
    expect(withVerificationFlowParam('/tuyendung/app/cai-dat/cong-ty?update=true')).toBe(
      '/tuyendung/app/cai-dat/cong-ty?update=true&from=verify',
    )
    expect(hasVerificationFlowParam('?update=true&from=verify')).toBe(true)
    expect(hasVerificationFlowParam('?update=true')).toBe(false)
  })

  it('keeps allSubmitted true while distinguishing pending review from approved', () => {
    const state = resolveEmployerVerificationState({
      onboarding: {
        phone_verified: true,
        company_linked: true,
        business_doc_current: true,
        business_doc_approved: false,
        candidate_dpa_submitted: true,
        candidate_dpa_approved: false,
        dpa_accepted: true,
      },
      verification_case: { status: 'pending' },
      verification_approved: false,
    })

    expect(state.submittedCount).toBe(5)
    expect(state.allSubmitted).toBe(true)
    expect(state.verificationApproved).toBe(false)
    expect(state.steps.find((s) => s.key === 'business_doc_current')?.status).toBe('pending_review')
    expect(state.steps.find((s) => s.key === 'candidate_dpa_submitted')?.status).toBe('pending_review')
    expect(state.getNextStepAfter('phone_verified')).toBeNull()
  })

  it('finds the next incomplete step sequentially and wraps around to earlier missing steps', () => {
    const state = resolveEmployerVerificationState({
      onboarding: {
        phone_verified: false,
        company_linked: true,
        business_doc_current: true,
        candidate_dpa_submitted: false,
        dpa_accepted: false,
      },
    })

    expect(state.nextIncompleteStep?.key).toBe('phone_verified')
    expect(state.getNextStepAfter('company_linked')?.key).toBe('candidate_dpa_submitted')
    expect(
      state.getNextStepAfter('dpa_accepted', {
        excludeRoute: '/tuyendung/app/cai-dat/bao-ve-du-lieu-ca-nhan',
      })?.key,
    ).toBe('phone_verified')
  })

  it('marks company step as pending_join when a join request is awaiting decision', () => {
    const state = resolveEmployerVerificationState(
      { onboarding: { company_linked: false } },
      { pendingJoinRequest: { public_id: 'cjr_1', company_name: 'Lumio Tech' } },
    )

    expect(state.steps.find((s) => s.key === 'company_linked')?.status).toBe('pending_join')
  })
})
