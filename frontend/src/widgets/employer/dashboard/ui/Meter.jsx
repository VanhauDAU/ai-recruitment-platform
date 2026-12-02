const TONE_CLASSES = {
  brand: 'bg-brand',
  info: 'bg-info',
  progress: 'bg-progress',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-fg-faint',
}

/** Thanh ngang 0–100 theo tone của design system (bước xác thực, bước phễu). */
export default function Meter({ value = 0, tone = 'brand', label }) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
    >
      <div className={`h-full rounded-full ${TONE_CLASSES[tone] || TONE_CLASSES.brand}`} style={{ width: `${percent}%` }} />
    </div>
  )
}
