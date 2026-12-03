import { ArrowRightIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Badge, Button, RadioGroup } from '@/shared/ui/core'

const MODES = [
  { value: 'manual', image: 'manual', title: m.employer_job_mode_manual_title, description: m.employer_job_mode_manual_description, action: m.employer_job_mode_manual_action },
  { value: 'ai_brief', image: 'ai-brief', title: m.employer_job_mode_brief_title, description: m.employer_job_mode_brief_description, action: m.employer_job_mode_brief_action, recommended: true },
  { value: 'jd_text', image: 'jd-text', title: m.employer_job_mode_jd_title, description: m.employer_job_mode_jd_description, action: m.employer_job_mode_jd_action },
]

/** Chọn cách tạo tin: nhập thủ công, AI viết từ brief hoặc chuẩn hóa JD có sẵn. Khối căn giữa vùng làm việc. */
export default function JobCreationModeChooser({ onChoose }) {
  const [mode, setMode] = useState('ai_brief')
  const selected = MODES.find((item) => item.value === mode)
  return (
    <div className="flex min-h-[calc(var(--workspace-viewport,100vh)-9rem)] items-center justify-center">
      <section aria-labelledby="job-mode-heading" className="flex w-full max-w-4xl flex-col items-center gap-6 rounded-2xl border border-line bg-surface p-4 text-center sm:p-8">
        <div className="flex flex-col gap-1">
          <h2 id="job-mode-heading" className="m-0 text-lg font-semibold sm:text-xl">{m.employer_job_mode_heading()}</h2>
          <p className="m-0 text-sm text-fg-muted">{m.employer_job_mode_subheading()}</p>
        </div>
        <RadioGroup
          variant="card"
          aria-labelledby="job-mode-heading"
          className="w-full text-left"
          value={mode}
          onChange={setMode}
          options={MODES.map((item) => ({
            value: item.value,
            media: <img src={`/images/employer/job-mode/${item.image}.webp`} alt="" width={720} height={540} decoding="async" />,
            label: (
              <span className="flex flex-wrap items-center gap-2 font-semibold">
                {item.title()}
                {item.recommended && <Badge tone="brand">{m.employer_job_mode_recommended()}</Badge>}
              </span>
            ),
            description: item.description(),
          }))}
        />
        <Button variant="primary" size="lg" className="w-full sm:w-auto sm:min-w-56" iconRight={<ArrowRightIcon aria-hidden />} onClick={() => onChoose(mode)}>
          {selected.action()}
        </Button>
      </section>
    </div>
  )
}
