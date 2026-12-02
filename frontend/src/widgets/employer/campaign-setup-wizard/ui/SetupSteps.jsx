import { Check, CircleAlert } from 'lucide-react'
import { m } from '@/shared/config/i18n'

const MARK = {
  done: 'border-success bg-success text-surface',
  todo: 'border-warning bg-warning-soft text-warning',
  ready: 'border-success bg-surface text-success',
  optional: 'border-line-strong bg-surface text-fg-muted',
}

/**
 * Thanh bước thiết lập: mỗi bước hiện trạng thái thật của dữ liệu, bấm để chuyển bước.
 * `locked`: chiến dịch chưa được tạo nên chỉ bước đầu dùng được.
 */
export default function SetupSteps({ steps, states, current, onSelect, locked = false }) {
  return (
    <nav aria-label={m.employer_campaign_setup_rail_aria()}>
      <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {steps.map((step, index) => {
          const state = states[step.key]
          const tone = state.done ? 'done' : step.optional ? 'optional' : step.key === 'launch' && state.ready ? 'ready' : 'todo'
          const isCurrent = step.key === current
          return (
            <li key={step.key} className="min-w-0">
              <button
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                disabled={locked && !isCurrent}
                onClick={() => onSelect(step.key)}
                className={`flex h-full w-full min-w-0 flex-col items-center gap-1.5 rounded-lg border-b-2 px-1 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55 sm:flex-row sm:items-start sm:gap-2.5 sm:px-3 sm:text-left ${isCurrent ? 'border-brand bg-surface' : 'border-transparent hover:bg-surface/70'}`}
              >
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${MARK[tone]} ${isCurrent ? 'ring-4 ring-brand-soft' : ''}`}
                >
                  {tone === 'done' ? <Check className="size-3.5" /> : tone === 'todo' && !isCurrent ? <CircleAlert className="size-3.5" /> : index + 1}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className={`text-xs font-semibold sm:text-sm ${isCurrent ? 'text-fg' : 'text-fg-muted'}`}>{step.title}</span>
                  <span className="hidden text-xs text-fg-subtle md:block">{state.summary}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
