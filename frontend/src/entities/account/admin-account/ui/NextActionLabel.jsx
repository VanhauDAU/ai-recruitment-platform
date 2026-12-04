import { StatusDot } from '@/shared/ui/core'

const TONES = { critical: 'danger', warning: 'warning', info: 'info', muted: 'neutral' }

export default function NextActionLabel({ action, prefix = '' }) {
  if (!action) return null
  return (
    <StatusDot tone={TONES[action.tone] ?? 'neutral'} className={action.tone === 'muted' ? 'text-fg-muted' : 'font-semibold'}>
      {`${prefix}${action.label}`}
    </StatusDot>
  )
}
