import { memo, useState } from 'react'

const COLS = 6
const ROWS = 5
const TINTS = ['#ffffff', '#ffffff', '#ffffff', '#d1fae5', '#fef3c7']

const between = (min, max) => min + Math.random() * (max - min)

function cellPosition(cell) {
  const col = cell % COLS
  const row = Math.floor(cell / COLS)
  return {
    left: `${((col + between(0.1, 0.9)) / COLS) * 100}%`,
    top: `${((row + between(0.1, 0.9)) / ROWS) * 100}%`,
  }
}

function makeStar(cell) {
  const sparkle = Math.random() < 0.2
  return {
    cell,
    sparkle,
    dense: (cell % COLS) % 2 !== Math.floor(cell / COLS) % 2,
    style: {
      ...cellPosition(cell),
      '--s': `${(sparkle ? between(10, 20) : between(1.5, 4)).toFixed(1)}px`,
      '--dur': `${(sparkle ? between(4, 8) : between(2.5, 6)).toFixed(2)}s`,
      '--delay': `${(-between(0, 8)).toFixed(2)}s`,
      '--c': TINTS[Math.floor(Math.random() * TINTS.length)],
    },
  }
}

function relocate(event) {
  const { left, top } = cellPosition(Number(event.currentTarget.dataset.cell))
  event.currentTarget.style.left = left
  event.currentTarget.style.top = top
}

function HeroStarfield() {
  const [stars] = useState(() => Array.from({ length: COLS * ROWS }, (_, cell) => makeStar(cell)))
  return (
    <div className="home-starfield" aria-hidden="true">
      {stars.map((star) => (
        <span
          key={star.cell}
          data-cell={star.cell}
          className={`home-star${star.sparkle ? ' home-star--sparkle' : ''}${star.dense ? ' home-star--dense' : ''}`}
          style={star.style}
          onAnimationIteration={relocate}
        />
      ))}
    </div>
  )
}

export default memo(HeroStarfield)
