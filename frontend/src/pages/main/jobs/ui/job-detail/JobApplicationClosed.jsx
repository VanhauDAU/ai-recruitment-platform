import { ChevronsRightIcon, CircleAlertIcon } from 'lucide-react'
import './job-application-closed.css'

function showRelatedJobs() {
  const section = document.getElementById('related-jobs')
  if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' })
  else window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
}

/** Shown in place of the apply button once the employer stopped recruiting. */
export default function JobApplicationClosed({ compact = false, className = '', onShowRelated = showRelatedJobs }) {
  return (
    <div className={`job-closed${compact ? ' job-closed--compact' : ''} ${className}`}>
      <span className="job-closed__badge">
        <CircleAlertIcon fill="currentColor" stroke="#fff" aria-hidden="true" className="job-closed__badge-icon" />
        Hết hạn ứng tuyển
      </span>
      <button type="button" onClick={onShowRelated} className="job-closed__related">
        <span className="job-closed__related-label">Xem việc làm liên quan</span>
        <ChevronsRightIcon aria-hidden="true" className="job-closed__related-icon" />
      </button>
    </div>
  )
}
