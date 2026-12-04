import { TriangleAlertIcon } from 'lucide-react'
import useInterviewConflicts, { conflictText } from '../model/use-interview-conflicts'

/** Busy at the chosen time (you or the chosen colleagues): a warning only, saving stays allowed. */
export default function ConflictHint({ values, exclude = '' }) {
  const conflicts = useInterviewConflicts(values, { exclude })
  if (!conflicts.length) return null
  return (
    <p className="iv-form__warning" role="status">
      <TriangleAlertIcon aria-hidden />
      <span>{conflicts.map(conflictText).join(' · ')}</span>
    </p>
  )
}
