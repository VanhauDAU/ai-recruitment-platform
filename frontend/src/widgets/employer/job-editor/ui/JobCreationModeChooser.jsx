import { ArrowRightIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Badge, Button, RadioGroup } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const MODES = [
  { value: 'manual', title: m.employer_job_mode_manual_title, description: m.employer_job_mode_manual_description, action: m.employer_job_mode_manual_action },
  { value: 'ai_brief', title: m.employer_job_mode_brief_title, description: m.employer_job_mode_brief_description, action: m.employer_job_mode_brief_action, recommended: true },
  { value: 'jd_text', title: m.employer_job_mode_jd_title, description: m.employer_job_mode_jd_description, action: m.employer_job_mode_jd_action },
]

/** Chọn cách tạo tin: nhập thủ công, AI viết từ brief hoặc chuẩn hóa JD có sẵn. */
export default function JobCreationModeChooser({ onChoose }) {
  const [mode, setMode] = useState('ai_brief')
  const selected = MODES.find((item) => item.value === mode)
  return (
    <Panel title={m.employer_job_mode_heading()} description={m.employer_job_mode_subheading()}>
      <div className="flex flex-col gap-4">
        <RadioGroup
          variant="card"
          aria-label={m.employer_job_mode_heading()}
          value={mode}
          onChange={setMode}
          options={MODES.map((item) => ({
            value: item.value,
            label: (
              <span className="flex flex-wrap items-center gap-2">
                {item.title()}
                {item.recommended && <Badge tone="brand">{m.employer_job_mode_recommended()}</Badge>}
              </span>
            ),
            description: item.description(),
          }))}
        />
        <Button variant="primary" className="self-stretch sm:self-end" iconRight={<ArrowRightIcon aria-hidden />} onClick={() => onChoose(mode)}>
          {selected.action()}
        </Button>
      </div>
    </Panel>
  )
}
