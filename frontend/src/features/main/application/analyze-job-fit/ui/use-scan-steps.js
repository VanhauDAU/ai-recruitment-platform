import { useEffect, useEffectEvent, useState } from 'react'
import { m } from '@/shared/config/i18n'

export const SCAN_STEPS = [
  { label: m.candidate_job_fit_step_queued, title: m.candidate_job_fit_step_queued_title, caption: m.candidate_job_fit_step_queued_caption },
  { label: m.candidate_job_fit_step_read, title: m.candidate_job_fit_step_read_title, caption: m.candidate_job_fit_step_read_caption },
  { label: m.candidate_job_fit_step_match, title: m.candidate_job_fit_step_match_title, caption: m.candidate_job_fit_step_match_caption },
  { label: m.candidate_job_fit_step_score, title: m.candidate_job_fit_step_score_title, caption: m.candidate_job_fit_step_score_caption },
]

// Backend chỉ báo queued/processing, nên các bước giữa chạy theo thời gian. Khi kết quả về sớm,
// các bước còn lại vẫn chạy nhanh lần lượt cho hết rồi mới báo xong để popup đổi sang kết quả.
const STEP_MS = [700, 2600, 3600]
const FAST_STEP_MS = 650
const DONE_HOLD_MS = 600

export function useScanSteps(status, onComplete) {
  const [step, setStep] = useState(0)
  const finished = status === 'succeeded'
  const complete = useEffectEvent(() => onComplete?.())

  useEffect(() => {
    if (step >= SCAN_STEPS.length) {
      const timer = setTimeout(complete, DONE_HOLD_MS)
      return () => clearTimeout(timer)
    }
    const waiting = status === 'queued' || step === SCAN_STEPS.length - 1
    if (!finished && waiting) return undefined
    const timer = setTimeout(() => setStep((current) => current + 1), finished ? FAST_STEP_MS : STEP_MS[step])
    return () => clearTimeout(timer)
  }, [step, status, finished])

  return step
}
