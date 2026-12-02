import {
  EMPLOYER_BUSINESS_LICENSE_URL,
  EMPLOYER_COMPANY_SETTINGS_URL,
  EMPLOYER_DATA_PROTECTION_URL,
  EMPLOYER_PHONE_VERIFY_URL,
} from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'

const INVALIDATED_CASE_STATUSES = new Set([
  'changes_requested',
  'rejected',
  'revoked',
  'expired',
])

const REACCEPT_DPA_STATUSES = new Set([
  'grace',
  'outdated',
  'hold',
  'legacy_unversioned',
])

export const EMPLOYER_VERIFICATION_STEP_CONFIGS = Object.freeze([
  {
    key: 'phone_verified',
    to: EMPLOYER_PHONE_VERIFY_URL,
    title: (siteName) => m.employer_account_checklist_phone_title({ siteName }),
    shortLabel: () => m.employer_account_checklist_step_short_phone(),
    actionLabel: () => m.employer_account_checklist_phone_action(),
    description: () => m.employer_account_checklist_phone_desc(),
  },
  {
    key: 'company_linked',
    to: `${EMPLOYER_COMPANY_SETTINGS_URL}?update=true`,
    title: () => m.employer_account_checklist_company_title(),
    shortLabel: () => m.employer_account_checklist_step_short_company(),
    actionLabel: () => m.employer_account_checklist_company_title(),
    description: () => m.employer_account_checklist_company_desc(),
  },
  {
    key: 'business_doc_current',
    to: EMPLOYER_BUSINESS_LICENSE_URL,
    title: () => m.employer_account_checklist_business_title(),
    shortLabel: () => m.employer_account_checklist_step_short_business(),
    actionLabel: () => m.employer_account_checklist_business_action(),
    description: () => m.employer_account_checklist_business_desc(),
  },
  {
    key: 'candidate_dpa_submitted',
    to: EMPLOYER_DATA_PROTECTION_URL,
    title: () => m.employer_account_checklist_candidate_dpa_title(),
    shortLabel: () => m.employer_account_checklist_step_short_candidate_dpa(),
    actionLabel: () => m.employer_account_checklist_candidate_dpa_action(),
    description: () => m.employer_account_checklist_candidate_dpa_desc(),
  },
  {
    key: 'dpa_accepted',
    to: EMPLOYER_DATA_PROTECTION_URL,
    title: (siteName) => m.employer_account_checklist_dpa_title({ siteName }),
    shortLabel: () => m.employer_account_checklist_step_short_dpa(),
    actionLabel: () => m.employer_account_checklist_dpa_action(),
    description: () => m.employer_account_checklist_dpa_desc(),
  },
])

/**
 * Ba bước quyết định cấp xác thực tài khoản (số điện thoại, công ty, giấy tờ đã được duyệt) —
 * danh sách gọn ở thẻ cấp xác thực và popover thanh bên. Hồ sơ bị yêu cầu bổ sung/thu hồi
 * thì bước giấy tờ quay về chưa xong.
 */
export function resolveEmployerAccountLevelSteps(verification = {}, verificationCase = {}) {
  const [phone, company, business] = EMPLOYER_VERIFICATION_STEP_CONFIGS
  const businessApproved = Boolean(verification.business_doc_approved)
    && !INVALIDATED_CASE_STATUSES.has(verificationCase?.status)
  return [
    { key: phone.key, label: phone.title(), to: phone.to, status: verification.phone_verified ? 'done' : 'todo' },
    { key: company.key, label: company.title(), to: company.to, status: verification.company_linked ? 'done' : 'todo' },
    { key: 'business_doc_approved', label: m.employer_account_level_step_business(), to: business.to, status: businessApproved ? 'done' : 'todo' },
  ]
}

/** Append `from=verify` cleanly to an internal verification step path. */
export function withVerificationFlowParam(path) {
  if (!path) return path
  const [pathname, hash = ''] = String(path).split('#')
  const [basePath, queryString = ''] = pathname.split('?')
  const params = new URLSearchParams(queryString)
  params.set('from', 'verify')
  const nextQuery = params.toString()
  return `${basePath}${nextQuery ? `?${nextQuery}` : ''}${hash ? `#${hash}` : ''}`
}

export function hasVerificationFlowParam(search) {
  return new URLSearchParams(search || '').get('from') === 'verify'
}

function resolveStepStatus(key, verification, caseStatus, dpaStatus, pendingJoinRequest) {
  if (key === 'phone_verified') {
    return verification.phone_verified ? 'done' : 'todo'
  }
  if (key === 'company_linked') {
    if (verification.company_linked) return 'done'
    return pendingJoinRequest?.public_id ? 'pending_join' : 'todo'
  }
  if (key === 'business_doc_current') {
    if (verification.business_doc_approved && !INVALIDATED_CASE_STATUSES.has(caseStatus)) {
      return 'approved'
    }
    if (verification.business_doc_current) return 'pending_review'
    if (INVALIDATED_CASE_STATUSES.has(caseStatus)) return 'needs_action'
    return 'todo'
  }
  if (key === 'candidate_dpa_submitted') {
    if (verification.candidate_dpa_approved) return 'approved'
    if (verification.candidate_dpa_submitted) {
      if (['changes_requested', 'rejected'].includes(caseStatus)) return 'needs_action'
      return 'pending_review'
    }
    return 'todo'
  }
  if (key === 'dpa_accepted') {
    if (verification.dpa_accepted) return 'done'
    return REACCEPT_DPA_STATUSES.has(dpaStatus) ? 'needs_reaccept' : 'todo'
  }
  return verification[key] ? 'done' : 'todo'
}

function isStepSubmitted(verification, key) {
  return Boolean(verification?.[key])
}

/**
 * Resolve unified 5-step preparation progress, per-step review state,
 * approval status, and next incomplete step from `/api/employer/me/`.
 */
export function resolveEmployerVerificationState(
  profile = {},
  { pendingJoinRequest = null, siteName = 'ProCV' } = {},
) {
  const verification = profile?.onboarding || {}
  const verificationCase = profile?.verification_case || {}
  const caseStatus = verificationCase.status || 'draft'
  const dpaStatus = profile?.dpa_status || ''
  const verificationApproved = Boolean(
    profile?.verification_approved
    || caseStatus === 'approved'
    || verification.representative_verified,
  )
  const hasComplianceHold = (profile?.blockers || []).some(
    (blocker) => blocker.code === 'compliance_hold_active',
  )

  const steps = EMPLOYER_VERIFICATION_STEP_CONFIGS.map((step) => {
    const done = isStepSubmitted(verification, step.key)
    const status = resolveStepStatus(
      step.key,
      verification,
      caseStatus,
      dpaStatus,
      pendingJoinRequest,
    )
    return {
      ...step,
      done,
      status,
      label: step.title(siteName),
      shortTitle: step.shortLabel(),
      actionText: step.actionLabel(),
      desc: step.description(),
      flowTo: withVerificationFlowParam(step.to),
    }
  })

  const submittedCount = steps.filter((step) => step.done).length
  const submittedTotal = steps.length
  const allSubmitted = submittedCount === submittedTotal
  const submittedPercent = Math.round((submittedCount / submittedTotal) * 100)
  const nextIncompleteStep = steps.find((step) => !step.done) || null

  function getNextStepAfter(currentKey, { excludeRoute } = {}) {
    const currentIndex = steps.findIndex((step) => step.key === currentKey)
    const ordered = currentIndex === -1
      ? steps
      : [...steps.slice(currentIndex + 1), ...steps.slice(0, currentIndex)]
    return ordered.find((step) => (
      !step.done && (!excludeRoute || step.to !== excludeRoute)
    )) || null
  }

  return {
    steps,
    submittedCount,
    submittedTotal,
    allSubmitted,
    submittedPercent,
    verificationApproved,
    caseStatus,
    verificationCase,
    dpaStatus,
    hasComplianceHold,
    nextIncompleteStep,
    getNextStepAfter,
  }
}
