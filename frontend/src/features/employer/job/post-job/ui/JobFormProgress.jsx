import { CheckIcon, CircleAlertIcon } from 'lucide-react'
import { useFormState, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { cx } from '@/shared/lib/cx'
import { Progress } from '@/shared/ui/core'
import { scrollToSection } from '../lib/scroll-to-section'
import { errorFieldNames, sectionOfField } from '../model/form-sections'
import { getJobFormProgress } from '../model/job-form-progress'

function StepIcon({ index, complete, invalid }) {
  return (
    <span
      aria-hidden
      className={cx(
        'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
        invalid ? 'bg-danger-soft text-danger' : complete ? 'bg-brand-strong text-white' : 'bg-subtle text-fg-muted',
      )}
    >
      {invalid ? <CircleAlertIcon /> : complete ? <CheckIcon /> : index + 1}
    </span>
  )
}

// Mục con lỗi khi một ô của nó (hoặc ô con `a.0.b`) đang có lỗi.
const itemIsInvalid = (item, names) => item.errorFields.some((field) => names.some((name) => name === field || name.startsWith(`${field}.`)))

/**
 * Mục lục + tiến độ của form tin: mỗi phần bao nhiêu mục đã điền, phần nào đang lỗi; bấm để
 * cuộn tới. Từ xl là thẻ dính bên trái liệt kê cả mục con, nhỏ hơn là một dải bước ở đầu form.
 */
export default function JobFormProgress() {
  const values = useWatch()
  const { errors } = useFormState()
  const sections = getJobFormProgress(values)
  const invalidNames = errorFieldNames(errors)
  const invalid = new Set(invalidNames.map(sectionOfField))
  const completed = sections.reduce((sum, item) => sum + item.completed, 0)
  const total = sections.reduce((sum, item) => sum + item.total, 0)
  const percent = total ? Math.round((completed / total) * 100) : 0
  const wide = useMediaQuery('(min-width: 1280px)')

  return (
    <nav
      aria-label={m.employer_job_form_progress_aria()}
      className={cx(
        'flex flex-col gap-3 rounded-xl border border-line bg-surface p-3',
        wide && 'sticky top-4 max-h-[calc(var(--workspace-viewport,100vh)-2rem)] overflow-y-auto p-4',
      )}
    >
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{m.employer_job_form_progress_title()}</span>
        <span className="text-brand-strong">{percent}%</span>
      </div>
      <Progress value={percent} tone="success" label={m.employer_job_form_progress_title()} />
      <ol className={cx('m-0 list-none p-0', wide ? 'flex flex-col gap-1' : 'grid grid-cols-2 gap-1 sm:grid-cols-4')}>
        {sections.map((section, index) => {
          const complete = section.total > 0 && section.completed === section.total
          return (
            <li key={section.key}>
              <button
                type="button"
                aria-label={`${section.label} ${section.completed}/${section.total}`}
                onClick={() => scrollToSection(section.key)}
                className={cx(
                  'flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-subtle',
                  invalid.has(section.key) ? 'text-danger' : 'text-fg',
                )}
              >
                <StepIcon index={index} complete={complete} invalid={invalid.has(section.key)} />
                <span className="min-w-0 flex-1 truncate">{section.label}</span>
                <span className="shrink-0 text-xs text-fg-muted tabular-nums">{section.completed}/{section.total}</span>
              </button>
              {wide && (
                <ul className="m-0 mb-1 flex list-none flex-col gap-1 py-1 pr-2 pl-10">
                  {section.items.map((item) => {
                    const itemInvalid = itemIsInvalid(item, invalidNames)
                    return (
                      <li key={item.label} className={cx('flex min-w-0 items-center gap-2 text-xs', itemInvalid ? 'text-danger' : item.done ? 'text-fg-muted' : 'text-fg-subtle')}>
                        <span
                          aria-hidden
                          className={cx(
                            'flex size-3.5 shrink-0 items-center justify-center rounded-full text-[10px]',
                            itemInvalid ? 'bg-danger-soft' : item.done ? 'bg-brand-strong text-white' : 'border border-line-strong',
                          )}
                        >
                          {itemInvalid ? <CircleAlertIcon /> : item.done && <CheckIcon />}
                        </span>
                        <span className="min-w-0 truncate">{item.label}</span>
                        <span className="sr-only">
                          {itemInvalid ? m.employer_job_form_item_invalid() : item.done ? m.employer_job_form_item_done() : m.employer_job_form_item_todo()}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
