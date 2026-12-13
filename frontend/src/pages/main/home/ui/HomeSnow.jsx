import { memo, useState } from 'react'

const LAYERS = [
  { kind: 'dot', count: 10, size: [3, 5], fall: [16, 22], opacity: [0.3, 0.5], sway: [6, 14] },
  { kind: 'star', count: 5, size: [9, 13], fall: [13, 18], opacity: [0.4, 0.55], sway: [10, 20] },
  { kind: 'crystal', count: 3, size: [15, 21], fall: [12, 16], opacity: [0.45, 0.6], sway: [14, 24] },
]
const TOTAL = LAYERS.reduce((sum, layer) => sum + layer.count, 0)
const CRYSTAL_ARM = 'M0 0V-44M0-13l-9-8M0-13l9-8M0-25l-12-10M0-25l12-10M0-36l-6-6M0-36l6-6'
const STAR_ARM = 'M0 0V-44M0-24l-12-12M0-24l12-12'
const ANGLES = [0, 60, 120, 180, 240, 300]

const between = ([min, max]) => min + Math.random() * (max - min)
const randomLeft = (slot) => `${((slot + Math.random()) / TOTAL) * 100}%`

function makeFlakes() {
  const slots = Array.from({ length: TOTAL }, (_, slot) => slot).sort(() => Math.random() - 0.5)
  return LAYERS.flatMap((layer) => Array.from({ length: layer.count }, (_, index) => {
    const slot = slots.pop()
    const fall = between(layer.fall)
    return {
      slot,
      kind: layer.kind,
      dense: index % 2 === 1,
      style: {
        left: randomLeft(slot),
        '--size': `${between(layer.size).toFixed(1)}px`,
        '--o': between(layer.opacity).toFixed(2),
        '--fall-dur': `${fall.toFixed(2)}s`,
        '--fall-delay': `${(-between([0, fall])).toFixed(2)}s`,
        '--sway': `${between(layer.sway).toFixed(0)}px`,
        '--sway-dur': `${between([2.6, 5]).toFixed(2)}s`,
        '--spin-dur': `${between([7, 16]).toFixed(2)}s`,
        '--spin-dir': Math.random() < 0.5 ? 'normal' : 'reverse',
      },
    }
  }))
}

function relocate(event) {
  if (event.target !== event.currentTarget) return
  event.currentTarget.style.left = randomLeft(Number(event.currentTarget.dataset.slot))
}

function Crystal({ arm }) {
  return ANGLES.map((angle) => <path key={angle} d={arm} transform={`rotate(${angle})`} />)
}

function HomeSnow() {
  const [flakes] = useState(makeFlakes)
  return (
    <div className="home-snow" aria-hidden="true">
      <svg className="home-snow-defs" width="0" height="0">
        <symbol id="home-snow-crystal" viewBox="-50 -50 100 100">
          <g className="home-snow-edge"><Crystal arm={CRYSTAL_ARM} /></g>
          <g className="home-snow-core"><Crystal arm={CRYSTAL_ARM} /></g>
          <circle r="6" fill="#fff" />
        </symbol>
        <symbol id="home-snow-star" viewBox="-50 -50 100 100">
          <g className="home-snow-edge"><Crystal arm={STAR_ARM} /></g>
          <g className="home-snow-core"><Crystal arm={STAR_ARM} /></g>
        </symbol>
      </svg>
      {flakes.map((flake) => (
        <span
          key={flake.slot}
          data-slot={flake.slot}
          className={`home-snowflake home-snowflake--${flake.kind}${flake.dense ? ' home-snowflake--dense' : ''}`}
          style={flake.style}
          onAnimationIteration={relocate}
        >
          {flake.kind === 'dot' ? <i /> : <svg><use href={`#home-snow-${flake.kind}`} /></svg>}
        </span>
      ))}
    </div>
  )
}

export default memo(HomeSnow)
