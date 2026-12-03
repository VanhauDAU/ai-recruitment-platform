import { CheckIcon, LoaderCircleIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Dialog } from '@/shared/ui/core'
import { ProcvMascot } from '@/shared/ui/mascot'

const STEP_INTERVAL_MS = 1400

// Các bước hiển thị theo nguồn nội dung. Server làm trong một lần gọi nên bước chỉ là
// nhịp kể chuyện: tự tiến đều rồi dừng ở bước cuối cho tới khi tạo xong.
const STEPS_BY_SOURCE = {
  upload: ['upload', 'template', 'editor'],
  sample: ['template', 'sample', 'profile', 'editor'],
  previous: ['template', 'previous', 'editor'],
  blank: ['template', 'profile', 'editor'],
}
const STEP_LABELS = {
  upload: m.candidate_cv_creating_step_upload,
  template: m.candidate_cv_creating_step_template,
  sample: m.candidate_cv_creating_step_sample,
  previous: m.candidate_cv_creating_step_previous,
  profile: m.candidate_cv_creating_step_profile,
  editor: m.candidate_cv_creating_step_editor,
}

function CreatingSteps({ steps }) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setCurrent((index) => Math.min(index + 1, steps.length - 1)), STEP_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [steps.length])
  return (
    <ol className="mt-5 space-y-2.5 text-left text-sm">
      {steps.map((step, index) => (
        <li key={step} className={`flex items-center gap-2.5 transition ${index > current ? 'text-slate-400' : 'text-slate-700'}`} aria-current={index === current ? 'step' : undefined}>
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${index < current ? 'bg-[var(--brand-primary)] text-white' : index === current ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]' : 'bg-slate-100'}`}>
            {index < current ? <CheckIcon aria-hidden className="text-xs" /> : index === current ? <LoaderCircleIcon aria-hidden className="animate-spin text-sm" /> : null}
          </span>
          <span className={index === current ? 'font-semibold' : ''}>{STEP_LABELS[step]()}</span>
        </li>
      ))}
    </ol>
  )
}

// Popup chờ khi bấm "Tạo CV": linh vật ProCV làm việc kèm các bước, không đóng được
// để người dùng không bấm lại hay rời trang giữa chừng.
export default function CvCreatingDialog({ open, source, templateName }) {
  return (
    <Dialog open={open} dismissible={false} closable={false} centered size="sm" label={m.candidate_cv_creating_title()}>
      <div role="status" aria-live="polite" className="flex flex-col items-center px-2 pb-2 pt-4 text-center">
        <ProcvMascot blink emotion="thinking" float pose="checklist" shadow="ground" size={112} talking />
        <h2 className="mt-4 text-xl font-extrabold text-slate-800">{m.candidate_cv_creating_title()}</h2>
        {templateName && <p className="mt-1 text-sm font-semibold text-[var(--brand-primary)]">{m.candidate_cv_creating_template({ template: templateName })}</p>}
        {open && <CreatingSteps key={source} steps={STEPS_BY_SOURCE[source] || STEPS_BY_SOURCE.blank} />}
        <p className="mt-5 text-xs text-slate-500">{m.candidate_cv_creating_note()}</p>
      </div>
    </Dialog>
  )
}
