const EMOJI_DIR = '/images/emoji'
const LAYER = { position: 'absolute', inset: 0, width: '100%', height: '100%' }

export default function AnimatedEmoji({ name, animated = false, size, className = '' }) {
  const box = size ? { width: size, height: size } : null
  const pixels = size || 56
  return (
    <span className={className} style={{ position: 'relative', display: 'block', ...box }} aria-hidden="true">
      <img src={`${EMOJI_DIR}/${name}-static.webp`} alt="" width={pixels} height={pixels} loading="lazy" decoding="async" style={LAYER} />
      {animated && <img src={`${EMOJI_DIR}/${name}.webp`} alt="" width={pixels} height={pixels} decoding="async" style={LAYER} />}
    </span>
  )
}
