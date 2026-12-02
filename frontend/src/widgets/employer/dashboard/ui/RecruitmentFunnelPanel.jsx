import { useId } from 'react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatNumber } from '@/shared/lib/format'
import { TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import './recruitment-funnel.css'

// Mỗi tầng: [mép, sáng, vành] của cùng một sắc để tạo khối 3D.
const STAGES = [
  { key: 'received', label: m.employer_workspace_dash_funnel_received, shades: ['#6b778a', '#c3cbd7', '#d5dbe4'] },
  { key: 'shortlisted', label: m.employer_workspace_dash_funnel_shortlisted, shades: ['#c98a12', '#fbd166', '#fde08f'] },
  { key: 'interviewed', label: m.employer_workspace_dash_funnel_interviewed, shades: ['#3c6bd6', '#93b4fb', '#b4cbfd'] },
  { key: 'accepted', label: m.employer_workspace_dash_funnel_accepted, shades: ['#1a9e6c', '#64dcad', '#94e9c7'] },
  { key: 'rejected', label: m.employer_workspace_dash_funnel_rejected, shades: ['#d4475a', '#f8a3ab', '#fbc0c5'] },
]

// Hình học SVG (đơn vị viewBox). Nhãn nằm bên trái phễu nên tâm phễu lệch phải.
const WIDTH = 540
const CENTER_X = 330
const LAYER_HEIGHT = 66
const LAYER_STEP = 78
const TOP_HALF_WIDTH = 185
const TAPER = 27 // độ thu hẹp trong một tầng
const RIM_OVERHANG = 6 // vành tầng dưới lộ ra quá tầng trên
const TILT = 0.09 // ry / rx của elip: góc nhìn xuống miệng phễu

const LAYERS = STAGES.map((stage, index) => {
  const top = TOP_HALF_WIDTH - index * (TAPER - RIM_OVERHANG)
  const y = 18 + index * LAYER_STEP
  return { ...stage, index, top, bottom: top - TAPER, y, bottomY: y + LAYER_HEIGHT }
})
const LAST = LAYERS[LAYERS.length - 1]
const HEIGHT = Math.ceil(LAST.bottomY + LAST.bottom * TILT + 16)

const percentFormatter = new Intl.NumberFormat(getIntlLocale(), { style: 'percent', maximumFractionDigits: 1 })
const pct = (value, axis) => `${(value / axis) * 100}%`

function bodyPath({ top, bottom, y, bottomY }) {
  return `M${CENTER_X - top} ${y}L${CENTER_X - bottom} ${bottomY}`
    + `A${bottom} ${bottom * TILT} 0 0 0 ${CENTER_X + bottom} ${bottomY}`
    + `L${CENTER_X + top} ${y}A${top} ${top * TILT} 0 0 1 ${CENTER_X - top} ${y}Z`
}

/** Phễu 3D: số hồ sơ tới từng bước, kèm tỉ lệ so với số hồ sơ nhận được. */
export default function RecruitmentFunnelPanel({ funnel = {} }) {
  const id = useId()
  const received = Number(funnel.received || 0)
  const count = (key) => Number(funnel[key] || 0)
  return (
    <Panel
      title={m.employer_workspace_dash_funnel_title()}
      description={m.employer_workspace_dash_funnel_description()}
      actions={<TextLink to={employerAppPath('/ho-so-ung-tuyen')} className="text-[13px]">{m.employer_workspace_dash_view_all()}</TextLink>}
    >
      <div className="rf-funnel">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <defs>
            <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.18" />
            </filter>
            <filter id={`${id}-text`}>
              <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#0f172a" floodOpacity="0.35" />
            </filter>
            {LAYERS.map(({ key, shades: [edge, light, rim] }) => (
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
          {/* Vẽ từ dưới lên để mép trước của tầng trên đè lên vành tầng dưới. */}
          <g filter={`url(#${id}-shadow)`}>
            {[...LAYERS].reverse().map((layer) => (
              <g key={layer.key} className="rf-funnel__layer" style={{ '--rf-index': layer.index }}>
                <ellipse cx={CENTER_X} cy={layer.y} rx={layer.top} ry={layer.top * TILT} fill={`url(#${id}-rim-${layer.key})`} />
                <path d={bodyPath(layer)} fill={`url(#${id}-body-${layer.key})`} />
                <text
                  x={CENTER_X}
                  y={layer.y + LAYER_HEIGHT / 2 + 8}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="rf-funnel__count"
                  filter={`url(#${id}-text)`}
                >
                  {formatNumber(count(layer.key))}
                </text>
              </g>
            ))}
          </g>
        </svg>
        <ol aria-label={m.employer_workspace_dash_funnel_title()} className="m-0 list-none p-0">
          {LAYERS.map(({ key, label, top, bottom, y, index }) => (
            <li
              key={key}
              className="rf-funnel__label"
              style={{ top: pct(y + LAYER_HEIGHT / 2 + 8, HEIGHT), right: pct(WIDTH - (CENTER_X - (top + bottom) / 2 - 14), WIDTH) }}
            >
              <span>{label()}<span className="sr-only">: {formatNumber(count(key))}</span></span>
              {index > 0 && received > 0 && <small>{percentFormatter.format(count(key) / received)}</small>}
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  )
}
