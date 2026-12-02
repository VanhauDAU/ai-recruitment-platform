import { RotateCwIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Alert, Button, LinkButton, Spinner } from '@/shared/ui/core'
import {
  employerReadinessAction,
  employerReadinessBlockersFor,
} from '../model/employer-readiness'
import './readiness-gate.css'

const CAPABILITY_TITLES = {
  job_workspace: m.employer_profile_gate_job_workspace(),
  candidate_data: m.employer_profile_gate_candidate_data(),
}

export default function EmployerReadinessGateState({
  capability,
  checking = false,
  error = false,
  readiness,
  onRetry,
  compact = false,
}) {
  if (checking) {
    return (
      <div className="readiness-gate readiness-gate--checking" data-compact={compact || undefined}>
        <Spinner size={compact ? 20 : 28} label={m.employer_profile_gate_checking()} />
      </div>
    )
  }

  const retryButton = (
    <Button size="sm" icon={<RotateCwIcon aria-hidden />} onClick={onRetry}>
      {m.employer_profile_gate_retry()}
    </Button>
  )

  if (error) {
    return (
      <div className="readiness-gate" data-compact={compact || undefined}>
        <Alert tone="danger" title={m.employer_profile_gate_error_title()} action={retryButton}>
          {m.employer_profile_gate_error_description()}
        </Alert>
      </div>
    )
  }

  const blockers = employerReadinessBlockersFor(readiness, capability)
  const primaryBlocker = blockers[0]
  const action = employerReadinessAction(primaryBlocker?.action)
  return (
    <div className="readiness-gate" data-compact={compact || undefined}>
      <Alert
        tone="warning"
        title={CAPABILITY_TITLES[capability] || m.employer_profile_gate_default_title()}
        action={(
          <>
            {primaryBlocker && <LinkButton to={action.to} variant="primary" size="sm">{action.label}</LinkButton>}
            {retryButton}
          </>
        )}
      >
        <ul className="readiness-gate__list">
          {(blockers.length ? blockers : readiness?.blockers || []).map((blocker) => (
            <li key={`${blocker.code}-${blocker.action}`}>{blocker.message}</li>
          ))}
        </ul>
      </Alert>
    </div>
  )
}
