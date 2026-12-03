import { employerAppPath } from '@/shared/config/portals'
import { Badge, Tooltip } from '@/shared/ui/core'

const STEP_META = {
  registration_completed: {
    label: 'Hồ sơ đăng ký',
    pageLabel: 'Hoàn thiện hồ sơ',
    path: employerAppPath('/hoan-thien-ho-so'),
  },
  email_verified: {
    label: 'Xác minh email',
    pageLabel: 'Xác minh email',
    path: employerAppPath('/xac-thuc-email'),
  },
}

function missingKeys(onboarding) {
  if (Array.isArray(onboarding?.missing_steps)) return onboarding.missing_steps
  if (!onboarding?.steps) return []
  return Object.entries(onboarding.steps)
    .filter(([, completed]) => !completed)
    .map(([key]) => key)
}

export default function InitialOnboardingStatus({ onboarding, completed = false }) {
  const isCompleted = onboarding?.completed ?? completed
  const missing = missingKeys(onboarding)
  const missingLabels = missing.map((key) => STEP_META[key]?.label || key)
  const pageLabels = missing.map((key) => STEP_META[key]?.pageLabel).filter(Boolean)
  const pageHints = missing.map((key) => STEP_META[key]?.path).filter(Boolean)
  let detail = 'Chưa xác định bước còn thiếu'
  if (isCompleted) detail = 'Đã đủ hồ sơ và email'
  else if (missingLabels.length) detail = `Thiếu: ${missingLabels.join(', ')}`

  return (
    <div className="grid justify-items-start gap-0.5">
      <Badge tone={isCompleted ? 'success' : 'warning'}>
        {isCompleted ? 'Đã hoàn tất' : 'Chưa hoàn tất'}
      </Badge>
      <span className="text-xs text-fg-muted">{detail}</span>
      {!isCompleted && pageLabels.length > 0 && (
        <Tooltip content={`Đường dẫn: ${pageHints.join('; ')}`}>
          <span tabIndex={0} className="cursor-help text-xs text-fg-muted underline decoration-dotted">
            Trang NTD: {pageLabels.join(', ')}
          </span>
        </Tooltip>
      )}
    </div>
  )
}
