import { useState } from 'react'
import { MASCOT_ASSETS, MASCOT_HATS } from './mascot-assets'
import './mascot.css'

const EMOTIONS = new Set(['neutral', 'happy', 'thinking', 'success', 'error'])
const GAZES = new Set(['neutral', 'down'])
const POSES = new Set(['neutral', 'wave', 'thumbsUp', 'checklist', 'frameGrip', 'coverEyes', 'peek'])
const SHADOWS = new Set(['floating', 'ground', 'none'])

function Layer({ className = '', src, style }) {
  return <img alt="" aria-hidden="true" draggable="false" src={src} style={style} className={`procv-mascot__layer ${className}`} />
}

export default function ProcvMascot({
  blink = false,
  className = '',
  emotion = 'neutral',
  float = false,
  gaze = 'neutral',
  hat = null,
  pose = 'neutral',
  shadow = 'none',
  size = 56,
  talking = false,
}) {
  const [blinkDelay] = useState(() => `${-(Math.random() * 4.5).toFixed(2)}s`)
  const resolvedEmotion = EMOTIONS.has(emotion) ? emotion : 'neutral'
  const resolvedGaze = GAZES.has(gaze) ? gaze : 'neutral'
  const resolvedPose = POSES.has(pose) ? pose : 'neutral'
  const resolvedShadow = SHADOWS.has(shadow) ? shadow : 'none'
  const arms = MASCOT_ASSETS.arms[resolvedPose]

  return (
    <span
      aria-hidden="true"
      className={`procv-mascot ${float ? 'procv-mascot--float' : ''} ${className}`}
      data-emotion={resolvedEmotion}
      data-gaze={resolvedGaze}
      data-pose={resolvedPose}
      style={{ height: size, width: size }}
    >
      {resolvedShadow !== 'none' && (
        <Layer
          className={float ? 'procv-mascot__shadow procv-mascot__shadow--float' : 'procv-mascot__shadow'}
          src={MASCOT_ASSETS.shadows[resolvedShadow]}
        />
      )}
      <Layer className="procv-mascot__body" src={MASCOT_ASSETS.body} />
      {/* key theo ảnh: đổi pose là dựng lại lớp tay để CSS của nơi dùng chạy hiệu ứng vào. */}
      {arms.right && <Layer key={arms.right} className="procv-mascot__arm procv-mascot__arm--right" src={arms.right} />}
      {arms.left && (
        <Layer
          key={arms.left}
          className={`procv-mascot__arm procv-mascot__arm--left ${resolvedPose === 'wave' ? 'procv-mascot__arm-wave' : ''}`}
          src={arms.left}
        />
      )}
      {arms.prop && <Layer className="procv-mascot__held-prop" src={arms.prop} />}
      {[].concat(arms.front ?? []).map((hand) => (
        <Layer key={hand} className="procv-mascot__hand-front" src={hand} />
      ))}
      {/* Đầu và mặt là nhóm riêng để nơi dùng xoay đầu quanh cổ; mặt dựng lại khi đổi cảm xúc. */}
      <span className="procv-mascot__group procv-mascot__head">
        <Layer src={MASCOT_ASSETS.head} />
        <span key={`${resolvedEmotion}-${resolvedGaze}`} className="procv-mascot__group procv-mascot__face">
          <Layer
            className={`procv-mascot__eyes-current ${blink ? 'procv-mascot__eyes-base' : ''}`}
            src={resolvedGaze === 'down' ? MASCOT_ASSETS.eyes.lookDown : MASCOT_ASSETS.eyes[resolvedEmotion]}
            style={blink ? { animationDelay: blinkDelay } : undefined}
          />
          {blink && (
            <Layer
              className="procv-mascot__eyes-blink"
              src={MASCOT_ASSETS.eyes.blink}
              style={{ animationDelay: blinkDelay }}
            />
          )}
          <Layer
            className={talking ? 'procv-mascot__mouth-base' : ''}
            src={MASCOT_ASSETS.mouths[resolvedEmotion]}
          />
          {talking && <Layer className="procv-mascot__mouth-talk" src={MASCOT_ASSETS.mouths.happy} />}
        </span>
        {MASCOT_HATS[hat] && <Layer className={`procv-mascot__hat procv-mascot__hat--${hat}`} src={MASCOT_HATS[hat]} />}
      </span>
      {(arms.face ?? []).map(({ side, src }) => (
        <Layer
          key={src}
          className={`procv-mascot__face-arm procv-mascot__face-arm--${side}`}
          src={src}
        />
      ))}
    </span>
  )
}
