const TOTAL_LEVELS = 3
const INVALIDATING_CASE_STATUSES = new Set([
  'changes_requested',
  'rejected',
  'revoked',
  'expired',
])

export function isEmployerVerificationInvalidated(verificationCase = {}) {
  return INVALIDATING_CASE_STATUSES.has(verificationCase.status)
}

export function getEmployerAccountVerificationLevel(
  verification = {},
  verificationCase = {},
  authoritative = undefined,
) {
  const authoritativeLevel = Number(
    typeof authoritative === 'object'
      ? authoritative?.level ?? authoritative?.account_level ?? authoritative?.employer_account_level
      : authoritative,
  )
  if (Number.isInteger(authoritativeLevel) && authoritativeLevel >= 0) {
    const level = Math.min(authoritativeLevel, TOTAL_LEVELS)
    return {
      level,
      total: TOTAL_LEVELS,
      percent: Math.round((level / TOTAL_LEVELS) * 100),
    }
  }

  const emailVerified = Boolean(verification.email_verified)
  const phoneVerified = Boolean(verification.phone_verified)
  const businessDocumentApproved = Boolean(
    verification.business_doc_approved
    && !isEmployerVerificationInvalidated(verificationCase),
  )
  const representativeApproved = verificationCase.status === 'approved'
    || Boolean(verification.representative_verified)

  let level = 0
  if (emailVerified) level = 1
  if (emailVerified && phoneVerified && businessDocumentApproved) level = 2
  if (level === 2 && representativeApproved) level = 3

  return {
    level,
    total: TOTAL_LEVELS,
    percent: Math.round((level / TOTAL_LEVELS) * 100),
  }
}
