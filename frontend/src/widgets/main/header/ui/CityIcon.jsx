import { useId } from 'react'

/** Đường chân trời nhiều màu cho nút ProCV City. */
export default function CityIcon({ size = 20 }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: size, height: size }}>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2ee07f" />
          <stop offset="1" stopColor="#00924a" />
        </linearGradient>
      </defs>
      <circle cx="18.4" cy="5.6" r="3.4" fill="#ffc53d" />
      <path d="M12 .8v2.4" stroke="#00924a" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="8.6" y="3" width="6.8" height="19" rx="1.2" fill={`url(#${id}t)`} />
      <rect x="1.6" y="9.4" width="7.6" height="12.6" rx="1.2" fill="#7fe3a8" />
      <rect x="14.8" y="11.6" width="7.6" height="10.4" rx="1.2" fill="#0a7a3f" />
      <g fill="#fff4c2">
        <rect x="10.2" y="6" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="6" width="1.4" height="1.4" rx=".3" />
        <rect x="10.2" y="9.2" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="9.2" width="1.4" height="1.4" rx=".3" />
        <rect x="10.2" y="12.4" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="12.4" width="1.4" height="1.4" rx=".3" />
        <rect x="16.6" y="14.4" width="1.4" height="1.4" rx=".3" /><rect x="19.2" y="14.4" width="1.4" height="1.4" rx=".3" />
        <rect x="16.6" y="17.4" width="1.4" height="1.4" rx=".3" /><rect x="19.2" y="17.4" width="1.4" height="1.4" rx=".3" />
      </g>
      <g fill="#00924a" opacity=".55">
        <rect x="3.4" y="12" width="1.4" height="1.4" rx=".3" /><rect x="6" y="12" width="1.4" height="1.4" rx=".3" />
        <rect x="3.4" y="15.2" width="1.4" height="1.4" rx=".3" /><rect x="6" y="15.2" width="1.4" height="1.4" rx=".3" />
      </g>
      <rect x="10.8" y="18.4" width="2.4" height="3.6" rx=".6" fill="#ffc53d" />
    </svg>
  )
}
