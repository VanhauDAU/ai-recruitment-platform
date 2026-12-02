import { Star } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import './choice.css'

/** Chấm sao 1–`max`. Bấm lại sao đang chọn để bỏ chọn; `readOnly` chỉ hiển thị. */
export default function Rating({ value = 0, onChange, max = 5, readOnly = false, label }) {
  const current = Number(value) || 0
  if (readOnly) {
    return (
      <span className="ds-rating" data-readonly role="img" aria-label={label || m.ui_rating({ value: current, max })}>
        {Array.from({ length: max }, (_, index) => (
          <span key={index} className="ds-rating__star" data-active={index < current || undefined}><Star aria-hidden /></span>
        ))}
      </span>
    )
  }
  return (
    <span className="ds-rating" role="radiogroup" aria-label={label}>
      {Array.from({ length: max }, (_, index) => {
        const score = index + 1
        return (
          <button
            key={score}
            type="button"
            role="radio"
            aria-checked={current === score}
            aria-label={m.ui_rating({ value: score, max })}
            className="ds-rating__star"
            data-active={score <= current || undefined}
            onClick={() => onChange?.(current === score ? 0 : score)}
          >
            <Star aria-hidden />
          </button>
        )
      })}
    </span>
  )
}
