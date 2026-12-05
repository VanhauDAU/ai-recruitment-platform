import { cx } from '@/shared/lib/cx'
import './choice.css'

export default function ChoiceCard({ title, description, className, ...props }) {
  return (
    <button type="button" className={cx('ds-choice-card', className)} {...props}>
      <span className="ds-check-label__text">
        <strong>{title}</strong>
        {description && <span className="ds-check-label__description">{description}</span>}
      </span>
    </button>
  )
}
