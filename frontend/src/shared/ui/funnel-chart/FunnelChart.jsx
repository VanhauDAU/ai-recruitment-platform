import { useId } from 'react'
import { getIntlLocale } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import './funnel-chart.css'

// [cạnh, giữa thân, vành] của từng tông; tông theo ý nghĩa giai đoạn, không theo thứ tự.
const TONES = {
  neutral: ['#6b778a', '#c3cbd7', '#d5dbe4'],
  violet: ['#6d5bd0', '#bcb1f7', '#d3cbfb'],
  warning: ['#c98a12', '#fbd166', '#fde08f'],
  info: ['#3c6bd6', '#93b4fb', '#b4cbfd'],
  success: ['#1a9e6c', '#64dcad', '#94e9c7'],
  danger: ['#d4475a', '#f8a3ab', '#fbc0c5'],
}

const WIDTH = 540
const CENTER_X = 330
const LAYER_HEIGHT = 66
const LAYER_STEP = 78
const TOP_HALF_WIDTH = 185
const TAPER = 27
const RIM_OVERHANG = 6
const TILT = 0.09

const percentFormatter = new Intl.NumberFormat(getIntlLocale(), { style: 'percent', maximumFractionDigits: 1 })
const pct = (value, axis) => `${(value / axis) * 100}%`
const formatCount = (value) => formatNumber(value, value >= 100_000 ? { notation: 'compact', maximumFractionDigits: 1 } : {})

function layout(stages) {
  const layers = stages.map((stage, index) => {
    const top = TOP_HALF_WIDTH - index * (TAPER - RIM_OVERHANG)
    const y = 18 + index * LAYER_STEP
    return { ...stage, value: Number(stage.value || 0), shades: TONES[stage.tone] ?? TONES.neutral, index, top, bottom: top - TAPER, y, bottomY: y + LAYER_HEIGHT }
  })
  const last = layers.at(-1)
  return { layers, height: Math.ceil(last.bottomY + last.bottom * TILT + 16) }
}

function bodyPath({ top, bottom, y, bottomY }) {
  return `M${CENTER_X - top} ${y}L${CENTER_X - bottom} ${bottomY}`
    + `A${bottom} ${bottom * TILT} 0 0 0 ${CENTER_X + bottom} ${bottomY}`
    + `L${CENTER_X + top} ${y}A${top} ${top * TILT} 0 0 1 ${CENTER_X - top} ${y}Z`
}

/**
 * Phễu 3D cho các giai đoạn nối tiếp (tối đa 6). Tỷ lệ ở nhãn tính trên giai đoạn đầu.
 * stages: [{ key, label, value, tone }] với tone thuộc TONES.
 */
export default function FunnelChart({ stages, label }) {
  const id = useId()
  const { layers, height } = layout(stages)
  const base = layers[0].value
  return (
    <div className="ds-funnel">
      <svg viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
        <defs>
          <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.18" />
          </filter>
          <filter id={`${id}-text`}>
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#0f172a" floodOpacity="0.35" />
          </filter>
          {layers.map(({ key, shades: [edge, light, rim] }) => (
            <g key={key}>
              <linearGradient id={`${id}-body-${key}`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor={edge} />
                <stop offset="0.42" stopColor={light} />
                <stop offset="0.58" stopColor={light} />
                <stop offset="1" stopColor={edge} />
              </linearGradient>
              <radialGradient id={`${id}-rim-${key}`} cx="0.5" cy="0.35" r="0.65">
                <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
                <stop offset="0.55" stopColor={rim} />
                <stop offset="1" stopColor={edge} />
              </radialGradient>
            </g>
          ))}
        </defs>
        <g filter={`url(#${id}-shadow)`}>
          {layers.toReversed().map((layer) => (
            <g key={layer.key} className="ds-funnel__layer" style={{ '--ds-funnel-index': layer.index }}>
              <ellipse cx={CENTER_X} cy={layer.y} rx={layer.top} ry={layer.top * TILT} fill={`url(#${id}-rim-${layer.key})`} />
              <path d={bodyPath(layer)} fill={`url(#${id}-body-${layer.key})`} />
              <text
                x={CENTER_X}
                y={layer.y + LAYER_HEIGHT / 2 + 8}
                textAnchor="middle"
                dominantBaseline="middle"
                className="ds-funnel__count"
                filter={`url(#${id}-text)`}
              >
                {formatCount(layer.value)}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <ol aria-label={label} className="ds-funnel__labels">
        {layers.map(({ key, label: stageLabel, value, top, bottom, y, index }) => (
          <li
            key={key}
            className="ds-funnel__label"
            style={{ top: pct(y + LAYER_HEIGHT / 2 + 8, height), right: pct(WIDTH - (CENTER_X - (top + bottom) / 2 - 14), WIDTH) }}
          >
            <span>{stageLabel}<span className="sr-only">: {formatNumber(value)}</span></span>
            {index > 0 && base > 0 && <small>{percentFormatter.format(value / base)}</small>}
          </li>
        ))}
      </ol>
    </div>
  )
}
