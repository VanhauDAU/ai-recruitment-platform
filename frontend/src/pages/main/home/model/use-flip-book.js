import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { playSoundEffect } from '@/shared/lib/sound-player'

const AUTO_FLIP_MS = 5000
const AUTO_OPEN_DELAY_MS = 900
const AUTO_TICK_MS = 250
const RESUME_AFTER_TOUCH_MS = 9000
const SWIPE_PX = 40
export const CLOSED = -1

export function useFlipBook(count) {
  const reducedMotion = useReducedMotion()
  const [first, setFirst] = useState(CLOSED)
  const [turning, setTurning] = useState(null)
  const [playing, setPlaying] = useState(true)
  const [held, setHeld] = useState(false)
  const bookRef = useRef(null)
  const resumeTimer = useRef(null)
  const swipe = useRef({ x: 0, moved: false })
  const lastTurnAt = useRef(0)
  const autoOpened = useRef(false)
  const canTurn = count > 1
  const lastSpread = count - 2

  const afterTurn = (kind) => (kind === 'next' ? first + 2 : kind === 'prev' ? first - 2 : CLOSED)

  function turn(direction, { byUser = false } = {}) {
    if (!canTurn || turning) return
    if (direction === 'prev' && first === CLOSED) return
    const kind = direction === 'next' && first >= lastSpread ? 'close' : direction
    playSoundEffect('pageFlip', { onlyIfUnlocked: !byUser })
    lastTurnAt.current = Date.now()
    if (reducedMotion) setFirst(afterTurn(kind))
    else setTurning(kind)
  }

  function finishTurn() {
    setFirst(afterTurn(turning))
    setTurning(null)
  }

  function goTo(index) {
    if (turning) return
    setFirst(index <= CLOSED ? CLOSED : Math.min(lastSpread, index - ((index + 1) % 2)))
  }

  function holdAfterTouch() {
    setHeld(true)
    clearTimeout(resumeTimer.current)
    resumeTimer.current = setTimeout(() => setHeld(false), RESUME_AFTER_TOUCH_MS)
  }

  const turnRef = useRef(turn)
  const closedRef = useRef(true)
  useEffect(() => {
    turnRef.current = turn
    closedRef.current = first === CLOSED
  })

  useEffect(() => {
    const book = bookRef.current
    if (!canTurn || !playing || held || reducedMotion || !book || !('IntersectionObserver' in window)) return undefined
    let visible = false
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !autoOpened.current && closedRef.current) {
        autoOpened.current = true
        lastTurnAt.current = Date.now() - AUTO_FLIP_MS + AUTO_OPEN_DELAY_MS
      }
    }, { threshold: 0.5 })
    observer.observe(book)
    const timer = setInterval(() => {
      if (!visible || document.hidden) return
      if (Date.now() - lastTurnAt.current >= AUTO_FLIP_MS) turnRef.current('next')
    }, AUTO_TICK_MS)
    return () => {
      clearInterval(timer)
      observer.disconnect()
    }
  }, [canTurn, playing, held, reducedMotion])

  useEffect(() => () => clearTimeout(resumeTimer.current), [])

  return {
    bookRef,
    first,
    turning,
    playing,
    canTurn,
    next: () => turn('next', { byUser: true }),
    prev: () => turn('prev', { byUser: true }),
    open: () => {
      holdAfterTouch()
      turn('next', { byUser: true })
    },
    goTo,
    finishTurn,
    togglePlaying: () => setPlaying((value) => !value),
    holdAfterTouch,
    bookProps: {
      onPointerEnter: (event) => event.pointerType === 'mouse' && setHeld(true),
      onPointerLeave: (event) => event.pointerType === 'mouse' && setHeld(false),
      onPointerDown: (event) => {
        swipe.current = { x: event.clientX, moved: false }
      },
      onPointerUp: (event) => {
        const dx = event.clientX - swipe.current.x
        if (Math.abs(dx) < SWIPE_PX) return
        swipe.current.moved = true
        holdAfterTouch()
        turn(dx < 0 ? 'next' : 'prev', { byUser: true })
      },
      onClickCapture: (event) => {
        if (!swipe.current.moved) return
        swipe.current.moved = false
        event.preventDefault()
        event.stopPropagation()
      },
    },
  }
}
