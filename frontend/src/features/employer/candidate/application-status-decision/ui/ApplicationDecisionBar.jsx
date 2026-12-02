import { CircleXIcon, ClockIcon, ThumbsUpIcon, TrophyIcon, UsersIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button } from '@/shared/ui/core'
import useApplicationDecision from '../model/use-application-decision'
import useUndoCountdown from '../model/use-undo-countdown'
import './application-decision.css'

const DECISIONS = [
  { status: 'shortlisted', label: m.employer_workspace_decision_shortlisted(), Icon: ThumbsUpIcon },
  { status: 'interviewed', label: m.employer_workspace_decision_interviewed(), Icon: UsersIcon },
  { status: 'accepted', label: m.employer_workspace_decision_accepted(), Icon: TrophyIcon },
  { status: 'rejected', label: m.employer_workspace_decision_rejected(), Icon: CircleXIcon },
]

/**
 * `pendingNotice` is the latest history row the recruiter may still undo
 * (`can_undo`): its notice has not reached the candidate yet. `onInterview` see
 * `useApplicationDecision`.
 */
export default function ApplicationDecisionBar({ application, candidateName, pendingNotice, onInterview }) {
  const { confirmationModal, decide, deciding, refreshHistory, undo, undoing } = useApplicationDecision(
    application,
    candidateName,
    { onInterview },
  )
  // Hidden the moment the window closes: the server would refuse the undo anyway.
  const undoSeconds = useUndoCountdown(pendingNotice?.deliver_at, refreshHistory)
  const canUndo = Boolean(pendingNotice) && undoSeconds > 0
  const allowed = application?.available_decisions || []
  const final = allowed.length === 0

  return (
    <div className="decision-bar">
      <div className="decision-bar__grid" role="group" aria-label={m.employer_workspace_decision_group()}>
        {DECISIONS.map(({ status, label, Icon }) => {
          const current = application?.status === status
          return (
            <button
              key={status}
              type="button"
              className={`decision-btn decision-btn--${status}${current ? ' is-current' : ''}`}
              aria-pressed={current}
              disabled={current || deciding || !allowed.includes(status)}
              onClick={() => decide(status)}
            >
              <span className="decision-btn__icon" aria-hidden><Icon /></span>
              <span className="decision-btn__label">{label}</span>
              {current && <span className="decision-btn__tag">{m.employer_workspace_decision_current()}</span>}
            </button>
          )
        })}
      </div>
      {canUndo && (
        <div className="decision-pending" role="status">
          <ClockIcon aria-hidden className="size-4" />
          <span>{m.employer_workspace_decision_notice_in({ seconds: undoSeconds })}</span>
          <Button size="sm" loading={undoing} onClick={undo}>{m.employer_workspace_decision_undo()}</Button>
        </div>
      )}
      {final && !canUndo && <p className="decision-bar__hint">{m.employer_workspace_decision_final()}</p>}
      {confirmationModal}
    </div>
  )
}
