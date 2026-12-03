import { m } from '@/shared/config/i18n'
import { Alert, Button, SkeletonBlock } from '@/shared/ui/core'

/**
 * Tóm tắt tác động trong ActionDialog. `facts` là cặp nhãn/giá trị một dòng (tone: warning |
 * danger | success), `blockers` chặn hành động, `notes` là hệ quả ngắn, `details` nằm sau
 * "Xem chi tiết".
 */
export default function ImpactFacts({
  blockers = [],
  changed = false,
  details,
  error,
  facts = [],
  heading = m.common_impact_heading(),
  loading = false,
  notes = [],
  onRetry,
}) {
  if (loading && !facts.length) {
    return (
      <section className="impact-facts" aria-busy="true" aria-label={heading}>
        <SkeletonBlock title={false} rows={2} />
      </section>
    )
  }
  if (error && !facts.length) {
    return (
      <Alert
        tone="danger"
        title={error}
        action={onRetry && <Button size="sm" onClick={onRetry}>{m.common_retry()}</Button>}
      />
    )
  }
  return (
    <section className="impact-facts" aria-label={heading} aria-live="polite">
      <h3 className="impact-facts__heading">{heading}</h3>
      {changed && <Alert tone="warning" title={m.common_impact_changed()} />}
      {facts.length > 0 && (
        <dl className="impact-facts__list">
          {facts.map((fact) => (
            <div key={fact.label} className="impact-facts__item" data-tone={fact.tone}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {notes.length > 0 && (
        <ul className="impact-facts__notes">
          {notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
      {blockers.map((blocker) => <Alert key={blocker} tone="danger" title={blocker} />)}
      {details && (
        <details>
          <summary>{m.common_show_details()}</summary>
          {details}
        </details>
      )}
    </section>
  )
}
