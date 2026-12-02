import { GlobeIcon, RotateCwIcon, ShieldCheckIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  createEmployerCompanyDomainClaim,
  domainClaimAllows,
  domainClaimStatusPresentation,
  employerProfileKeys,
  formatDomainClaimDate,
  getEmployerCompanyDomainClaims,
  getEmployerProfile,
  requestEmployerCompanyDomainManualReview,
  rotateEmployerCompanyDomainClaim,
  verifyEmployerCompanyDomainClaim,
} from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Alert, Badge, Button, Field, QueryState, SkeletonText, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import DomainClaimDnsValue from './DomainClaimDnsValue'

const ACTIONS = 'flex flex-col gap-2 sm:flex-row sm:flex-wrap'

function withoutChallengeSecret(claim) {
  if (!claim) return claim
  const { txt_value: _txtValue, ...safeClaim } = claim
  return safeClaim
}

function methodLabel(method) {
  if (method === 'admin_manual') return m.employer_account_domain_method_admin()
  if (method === 'legacy_inferred') return m.employer_account_domain_method_legacy()
  return 'DNS TXT'
}

// Gửi yêu cầu quản trị viên xác minh thủ công khi không sửa được DNS.
function ManualReviewForm({ claim, busy, onCancel, onSubmit }) {
  const [reason, setReason] = useState('')
  async function submit() {
    const normalized = reason.trim()
    if (normalized.length < 10) {
      message.error(m.employer_account_domain_reason_too_short())
      return
    }
    await onSubmit(claim, normalized)
  }
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-lg border border-line bg-subtle p-3 sm:p-4">
      <Field label={m.employer_account_domain_manual_reason_label()}>
        <Textarea rows={3} maxLength={1000} showCount value={reason} placeholder={m.employer_account_domain_manual_reason_placeholder()} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button disabled={busy} onClick={onCancel}>{m.employer_account_domain_close()}</Button>
        <Button variant="primary" loading={busy} onClick={submit}>{m.employer_account_domain_send_request()}</Button>
      </div>
    </div>
  )
}

function DomainClaimCard({ claim, challenge, busy, onVerify, onRotate, onManualReview }) {
  const [manualOpen, setManualOpen] = useState(false)
  const status = domainClaimStatusPresentation(claim)
  const txtValue = challenge?.txt_value
  const notice = claim.status === 'verified'
    ? { tone: 'success', title: `${m.employer_account_domain_verified_notice()}${claim.next_check_at ? m.employer_account_domain_next_check({ date: formatDomainClaimDate(claim.next_check_at) }) : ''}` }
    : claim.grace_expires_at
      ? { tone: 'warning', title: m.employer_account_domain_grace_title(), body: m.employer_account_domain_grace_desc({ date: formatDomainClaimDate(claim.grace_expires_at) }) }
      : null

  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value)
      message.success(m.employer_account_domain_copied({ label }))
    } catch {
      message.error(m.employer_account_domain_copy_failed({ label }))
    }
  }

  return (
    <article className="min-w-0 rounded-lg border border-line p-4 sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-fg">
            <GlobeIcon aria-hidden className="shrink-0 text-brand-strong" />
            <span className="break-all">{claim.domain}</span>
          </p>
          <p className="mt-1 text-xs text-fg-subtle">{m.employer_account_domain_method_label()} {methodLabel(claim.method)}</p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      {notice && <div className="mt-4"><Alert tone={notice.tone} title={notice.title}>{notice.body}</Alert></div>}

      {claim.method === 'dns_txt' && claim.txt_name && claim.status !== 'verified' && (
        <div className="mt-4 flex flex-col gap-3 rounded-lg bg-brand-soft p-3 sm:p-4">
          <p className="text-sm leading-6 text-fg-muted">
            {m.employer_account_domain_txt_intro_before()}<strong>TXT</strong>{m.employer_account_domain_txt_intro_after()}
          </p>
          <DomainClaimDnsValue label={m.employer_account_domain_record_name()} value={claim.txt_name} onCopy={copy} />
          {txtValue
            ? <DomainClaimDnsValue label={m.employer_account_domain_txt_value()} value={txtValue} onCopy={copy} />
            : <Alert tone="info" title={m.employer_account_domain_txt_once_title()}>{m.employer_account_domain_txt_once_desc()}</Alert>}
          {claim.challenge_expires_at && (
            <p className="text-xs text-fg-subtle">{m.employer_account_domain_code_expires()} {formatDomainClaimDate(claim.challenge_expires_at)}</p>
          )}
        </div>
      )}

      <div className={`mt-4 ${ACTIONS}`}>
        {domainClaimAllows(claim, 'verify') && (
          <Button variant="primary" icon={<ShieldCheckIcon aria-hidden />} loading={busy} onClick={() => onVerify(claim)}>
            {m.employer_account_domain_check_dns()}
          </Button>
        )}
        {domainClaimAllows(claim, 'rotate') && (
          <ConfirmAction
            title={m.employer_account_domain_rotate_title()}
            description={m.employer_account_domain_rotate_desc()}
            confirmText={m.employer_account_domain_rotate_confirm()}
            cancelText={m.employer_account_domain_close()}
            onConfirm={() => onRotate(claim)}
            onConfirmError={(error) => message.error(getApiErrorMessage(error, m.employer_account_domain_rotate_failed()))}
          >
            <Button icon={<RotateCwIcon aria-hidden />} disabled={busy}>{m.employer_account_domain_rotate_txt()}</Button>
          </ConfirmAction>
        )}
        {domainClaimAllows(claim, 'request_manual_review') && !manualOpen && (
          <Button disabled={busy} onClick={() => setManualOpen(true)}>{m.employer_account_domain_request_manual()}</Button>
        )}
      </div>

      {manualOpen && (
        <ManualReviewForm
          claim={claim}
          busy={busy}
          onCancel={() => setManualOpen(false)}
          onSubmit={async (item, reason) => {
            await onManualReview(item, reason)
            setManualOpen(false)
          }}
        />
      )}
    </article>
  )
}

/** Xác minh tên miền công ty bằng bản ghi DNS TXT (hoặc nhờ quản trị viên xác minh thủ công). */
export default function EmployerCompanyDomainVerification({ className = '', companyLinked }) {
  const queryClient = useQueryClient()
  const [challenges, setChallenges] = useState({})
  const profileQuery = useQuery({ queryKey: employerProfileKeys.profile, queryFn: getEmployerProfile, enabled: companyLinked == null })
  const hasCompany = companyLinked ?? Boolean(profileQuery.data?.company)
  const claimsQuery = useQuery({ queryKey: employerProfileKeys.companyDomainClaims, queryFn: getEmployerCompanyDomainClaims, enabled: hasCompany })

  const updateClaim = (claim) => {
    if (claim?.txt_value) setChallenges((current) => ({ ...current, [claim.public_id]: claim }))
    queryClient.setQueryData(employerProfileKeys.companyDomainClaims, (current = []) => {
      const safeClaim = withoutChallengeSecret(claim)
      return current.some((item) => item.public_id === safeClaim.public_id)
        ? current.map((item) => (item.public_id === safeClaim.public_id ? safeClaim : item))
        : [safeClaim, ...current]
    })
  }
  const mutationOptions = (successMessage) => ({
    onSuccess: async (claim) => {
      updateClaim(claim)
      message.success(successMessage)
      await queryClient.invalidateQueries({ queryKey: employerProfileKeys.profile })
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_account_domain_update_failed())),
  })
  const createMutation = useMutation({ mutationFn: createEmployerCompanyDomainClaim, ...mutationOptions(m.employer_account_domain_created()) })
  const verifyMutation = useMutation({ mutationFn: (claim) => verifyEmployerCompanyDomainClaim(claim.public_id), ...mutationOptions(m.employer_account_domain_checked()) })
  const rotateMutation = useMutation({ mutationFn: (claim) => rotateEmployerCompanyDomainClaim(claim.public_id, claim.lock_version), ...mutationOptions(m.employer_account_domain_rotated()) })
  const manualMutation = useMutation({
    mutationFn: ({ claim, reason }) => requestEmployerCompanyDomainManualReview(claim.public_id, { lockVersion: claim.lock_version, reason }),
    ...mutationOptions(m.employer_account_domain_manual_sent()),
  })
  const busy = createMutation.isPending || verifyMutation.isPending || rotateMutation.isPending || manualMutation.isPending
  const claims = claimsQuery.data || []

  let body
  if (profileQuery.isError && companyLinked == null) body = <Alert tone="danger" title={m.employer_account_domain_company_load_failed()} />
  else if (profileQuery.isLoading) body = <SkeletonText lines={3} />
  else if (!hasCompany) body = <Alert tone="info" title={m.employer_account_domain_no_company_title()}>{m.employer_account_domain_no_company_desc()}</Alert>
  else {
    body = (
      <QueryState
        query={claimsQuery}
        skeleton={<SkeletonText lines={4} />}
        errorTitle={m.employer_account_domain_claims_load_failed()}
        empty={<Alert tone="info" title={m.employer_account_domain_empty_title()}>{m.employer_account_domain_empty_desc()}</Alert>}
      >
        <div className="grid min-w-0 gap-4">
          {claims.map((claim) => (
            <DomainClaimCard
              key={claim.public_id}
              claim={claim}
              challenge={challenges[claim.public_id]}
              busy={busy}
              onVerify={(item) => verifyMutation.mutate(item)}
              onRotate={(item) => rotateMutation.mutateAsync(item)}
              onManualReview={(item, reason) => manualMutation.mutateAsync({ claim: item, reason })}
            />
          ))}
        </div>
      </QueryState>
    )
  }

  return (
    <div className={className}>
      <Panel
        title={m.employer_account_domain_title()}
        description={m.employer_account_domain_subtitle()}
        actions={hasCompany && claimsQuery.isSuccess && claims.length === 0 && (
          <Button variant="primary" disabled={busy} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>
            {m.employer_account_domain_create_code()}
          </Button>
        )}
      >
        {body}
      </Panel>
    </div>
  )
}
