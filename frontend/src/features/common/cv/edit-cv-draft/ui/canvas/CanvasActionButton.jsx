import { Tooltip } from '@/shared/ui/core'

const CANVAS_ACTION_TONES = {
  default: 'border-slate-200 text-slate-600 hover:border-[var(--cv-theme)] hover:bg-[color:var(--cv-theme)] hover:text-white',
  danger: 'border-rose-200 text-rose-600 hover:border-rose-500 hover:bg-rose-500 hover:text-white',
  primary: 'border-emerald-300 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-600 hover:text-white',
}

export default function CanvasActionButton({ label, ariaLabel = label, tone = 'default', compact = false, className = '', children, ...props }) {
  return <Tooltip content={label}><button type="button" aria-label={ariaLabel} className={`flex ${compact ? 'h-6 min-w-6' : 'h-7 min-w-7'} cursor-pointer items-center justify-center gap-1 rounded-md border bg-white px-1 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-30 ${CANVAS_ACTION_TONES[tone]} ${className}`} {...props}>{children}</button></Tooltip>
}
