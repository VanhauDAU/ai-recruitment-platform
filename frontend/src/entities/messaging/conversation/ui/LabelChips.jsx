/** Icon thẻ nhãn: thân tô theo màu nhãn (`--pc-label`), viền và dây theo màu chữ. */
export function LabelIcon({ color, className = '' }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`pc-label-icon pc-label--${color} ${className}`}>
      <path className="pc-label-icon__string" d="M16.6 6.6C16.8 3.6 18.6 1.8 20.4 2.1c1.9.3 2.2 2.7.9 5.1" />
      <path
        className="pc-label-icon__body"
        d="M12.1 3.2h8.2a.9.9 0 0 1 .9.9v8.2a1.6 1.6 0 0 1-.47 1.13l-7.9 7.9a1.6 1.6 0 0 1-2.26 0l-7.9-7.9a1.6 1.6 0 0 1 0-2.26l7.9-7.9a1.6 1.6 0 0 1 1.13-.47z"
      />
      <circle className="pc-label-icon__hole" cx="16.6" cy="7.9" r="1.9" />
    </svg>
  )
}

export default function LabelChips({ labels, className = '' }) {
  if (!labels?.length) return null
  return (
    <span className={`pc-labels ${className}`}>
      {labels.map((label) => (
        <span key={label.public_id} className={`pc-label pc-label--${label.color}`}>
          <LabelIcon color={label.color} />
          {label.name}
        </span>
      ))}
    </span>
  )
}
