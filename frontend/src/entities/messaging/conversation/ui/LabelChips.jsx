export function LabelDot({ color }) {
  return <span aria-hidden className={`pc-label-dot pc-label--${color}`} />
}

export default function LabelChips({ labels, className = '' }) {
  if (!labels?.length) return null
  return (
    <span className={`pc-labels ${className}`}>
      {labels.map((label) => (
        <span key={label.public_id} className={`pc-label pc-label--${label.color}`}>{label.name}</span>
      ))}
    </span>
  )
}
