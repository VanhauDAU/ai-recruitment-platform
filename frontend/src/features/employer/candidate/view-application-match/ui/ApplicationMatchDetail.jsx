import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { CircleCheckIcon, CircleDashedIcon, CircleMinusIcon, InfoIcon, SparklesIcon } from 'lucide-react'
import { applicationKeys, getRecruiterApplicationMatch } from '@/entities/application/application'
import {
  confidenceLabel,
  criterionLabel,
  criterionStatusLabel,
  criterionSummary,
  fitLevelLabel,
  groupMissingSkills,
} from '@/entities/application/job-fit'
import { m } from '@/shared/config/i18n'
import { useCountUp } from '@/shared/hooks/use-count-up'
import { formatDateTime } from '@/shared/lib/date-time'
import { cx } from '@/shared/lib/cx'
import { Alert, Badge, Button, EmptyState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import './application-match.css'
import { prefersReducedMotion } from '@/shared/lib/motion'

const POLL_MS = 5000
const FAILED_COPY = {
  cv_text_unavailable: () => m.employer_workspace_app_fit_failed_cv(),
  cv_insufficient_content: () => m.employer_workspace_app_fit_failed_cv(),
  job_text_too_short: () => m.employer_workspace_app_fit_failed_job(),
}
// Màu theo mức: chỉ mức phù hợp trở lên dùng màu thương hiệu.
const LEVEL_TONES = { very_high: 'text-brand-strong', high: 'text-brand-strong', medium: 'text-warning', low: 'text-fg-muted' }
const REQUIREMENT = {
  met: { icon: CircleCheckIcon, className: 'text-success', label: () => m.employer_workspace_match_requirement_met() },
  partial: { icon: CircleDashedIcon, className: 'text-warning', label: () => m.employer_workspace_match_requirement_partial() },
  unmet: { icon: CircleMinusIcon, className: 'text-fg-faint', label: () => m.employer_workspace_match_requirement_unmet() },
}
const QUOTE = 'mt-1 block border-l-2 border-line pl-2 text-xs leading-5 text-fg-subtle [overflow-wrap:anywhere]'

function Meter({ value, index = 0 }) {
  return (
    <span aria-hidden className="amx-meter block h-1.5 overflow-hidden rounded-full bg-subtle" style={{ '--amx-i': index }}>
      <span className="block h-full rounded-full bg-brand" style={{ width: `${value}%` }} />
    </span>
  )
}

const RING_RADIUS = 42
const RING_LENGTH = 2 * Math.PI * RING_RADIUS
/** Vòng điểm tổng: cung quét tới điểm kèm núm ở đầu cung, số ở giữa đếm lên cùng nhịp. */
function ScoreRing({ score }) {
  const gradientId = `amx-${useId().replace(/[^\w-]/g, '')}`
  const still = prefersReducedMotion()
  const counted = useCountUp(score, { duration: 1100, enabled: !still })
  const ratio = Math.min(100, Math.max(0, score)) / 100
  const offset = RING_LENGTH * (1 - ratio)
  return (
    <div
      className="amx-ring"
      role="img"
      aria-label={m.fit_score_aria({ score })}
      style={{ '--amx-len': `${RING_LENGTH}px`, '--amx-turn': `${ratio * 360}deg` }}
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" className="amx-ring__stop-a" />
            <stop offset="100%" className="amx-ring__stop-b" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={RING_RADIUS} fill="none" strokeWidth="8" className="amx-ring__track" />
        <circle
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="amx-ring__arc"
          stroke={`url(#${gradientId})`}
          strokeDasharray={`${RING_LENGTH}px`}
          strokeDashoffset={`${offset}px`}
        />
        <g className="amx-ring__knob">
          <circle cx={50 + RING_RADIUS} cy="50" r="5" className="amx-ring__ping" />
          <circle cx={50 + RING_RADIUS} cy="50" r="5" className="amx-ring__dot" />
        </g>
      </svg>
      <span aria-hidden className="amx-ring__value">
        <strong>{still ? score : counted}</strong>
        <span>/100</span>
      </span>
    </div>
  )
}

function Verdict({ jobTitle, match }) {
  const { overall, flags = {} } = match.result
  const notes = [
    confidenceLabel(overall.confidence),
    flags.relevance_discount_applied && m.fit_note_relevance_discount(),
    flags.language_cap_applied && m.fit_note_language_cap(),
    flags.experience_estimated && m.fit_note_experience_estimated(),
  ].filter(Boolean)
  return (
    <Panel className={`amx-verdict amx-verdict--${overall.level}`}>
      <div className="flex flex-col gap-4 @lg:flex-row @lg:items-center">
        <ScoreRing score={overall.score} />
        <div className="amx-rise flex min-w-0 flex-1 flex-col gap-1.5">
          <p className={cx('m-0 flex items-center gap-2 text-lg font-semibold', LEVEL_TONES[overall.level])}>
            <SparklesIcon aria-hidden className="amx-spark" />
            {fitLevelLabel(overall.level)}
          </p>
          <p className="m-0 text-[13px] text-fg-muted">{m.employer_workspace_match_job({ job: jobTitle || '' })}</p>
          {match.analysed_at && (
            <p className="m-0 text-xs text-fg-faint">{m.employer_workspace_match_analysed_at({ time: formatDateTime(match.analysed_at) })}</p>
          )}
          {notes.length > 0 && <p className="m-0 mt-1 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-fg-muted">{notes.join(' ')}</p>}
        </div>
      </div>
    </Panel>
  )
}

function Criteria({ components }) {
  return (
    <Panel title={m.employer_workspace_match_criteria_title()}>
      <ul className="m-0 grid list-none gap-3 p-0 @lg:grid-cols-2 @4xl:grid-cols-3">
        {components.map((component, index) => {
          const scored = component.status === 'ok'
          const summary = component.summary || criterionSummary(component)
          return (
            <li key={component.key} className="flex flex-col gap-2 rounded-lg border border-line p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold text-fg">{criterionLabel(component.key)}</span>
                {scored
                  ? <strong className="text-base font-semibold tabular-nums text-fg">{component.score}</strong>
                  : <span className="text-xs text-fg-faint">{criterionStatusLabel(component.status)}</span>}
              </div>
              {scored && <Meter value={component.score} index={index} />}
              {summary && <p className="m-0 text-xs leading-5 text-fg-subtle">{summary}</p>}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function Skills({ skills }) {
  const missing = groupMissingSkills(skills.missing)
  return (
    <Panel title={m.employer_workspace_match_skills_title()} bodyClassName="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="m-0 text-xs font-semibold text-fg-subtle">{m.fit_skills_matched({ count: skills.matched.length })}</p>
        {skills.matched.length ? (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {skills.matched.map((skill) => (
              <li key={skill.name} className="flex gap-2 text-[13px]">
                <CircleCheckIcon aria-hidden className="mt-0.5 text-success" />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium text-fg">
                    {skill.name}
                    {skill.importance === 'preferred' && <Badge>{m.fit_skill_preferred()}</Badge>}
                    {!skill.evidence && <Badge>{m.fit_skill_listed_only()}</Badge>}
                  </span>
                  {skill.evidence && <q className={QUOTE}>{skill.evidence}</q>}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="m-0 text-xs text-fg-faint">{m.fit_skills_matched_empty()}</p>}
      </div>
      {missing.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <p className="m-0 text-xs font-semibold text-fg-subtle">{m.fit_skills_missing({ count: missing.length })}</p>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {missing.map((skill) => (
              <li key={skill.key}>
                <Badge tone={skill.importance === 'required' ? 'warning' : 'neutral'}>
                  {skill.names.join(' / ')}
                  {skill.importance !== 'required' && ` · ${m.fit_skill_preferred()}`}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}

function Requirements({ requirements }) {
  // Chỉ mục "Đạt" mới tính là đáp ứng; "Đạt một phần" đếm riêng để khớp biểu tượng từng dòng.
  const reached = requirements.filter((row) => row.status === 'met').length
  const partial = requirements.filter((row) => row.status === 'partial').length
  return (
    <Panel
      title={m.employer_workspace_match_requirements_title()}
      actions={(
        <span className="flex flex-wrap justify-end gap-1">
          <Badge tone="brand">{m.employer_workspace_match_requirements_reached({ reached, total: requirements.length })}</Badge>
          {partial > 0 && <Badge tone="warning">{m.employer_workspace_match_requirements_partial({ count: partial })}</Badge>}
        </span>
      )}
    >
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {requirements.map((row, index) => {
          const meta = REQUIREMENT[row.status] || REQUIREMENT.unmet
          const Icon = meta.icon
          return (
            <li key={`${index}-${row.text}`} className="flex gap-2 text-[13px]">
              <Icon role="img" aria-label={meta.label()} className={cx('mt-0.5 shrink-0', meta.className)} />
              <span className="min-w-0">
                <span className="text-fg">{row.text}</span>
                {row.evidence && <q className={QUOTE}>{row.evidence}</q>}
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function HowScored() {
  return (
    <details className="rounded-xl border border-line bg-surface px-4 py-3 text-[13px]">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-fg [&::-webkit-details-marker]:hidden">
        <InfoIcon aria-hidden className="text-fg-subtle" />
        {m.employer_workspace_match_how_title()}
      </summary>
      <ul className="m-0 mt-2 flex flex-col gap-1.5 pl-6 text-xs leading-5 text-fg-subtle">
        <li>{m.employer_workspace_match_how_weights()}</li>
        <li>{m.employer_workspace_match_how_source()}</li>
        <li>{m.employer_workspace_match_how_relevance()}</li>
        <li>{m.employer_workspace_app_fit_disclaimer()}</li>
      </ul>
    </details>
  )
}

/**
 * Giải thích mức phù hợp của một hồ sơ: vòng điểm và kết luận, từng tiêu chí, kỹ năng có/thiếu
 * kèm câu trích CV, yêu cầu của tin đáp ứng tới đâu, và cách tính điểm. Bố cục theo bề ngang
 * vùng chứa (tab rộng của drawer hay Sheet hẹp). Đang phân tích thì hỏi lại mỗi 5 giây.
 */
export default function ApplicationMatchDetail({ application }) {
  const matchQuery = useQuery({
    queryKey: applicationKeys.recruiterMatch(application.public_id),
    queryFn: () => getRecruiterApplicationMatch(application.public_id),
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? POLL_MS : false),
  })
  const match = matchQuery.data

  if (matchQuery.isLoading) return <SkeletonText lines={8} />
  if (matchQuery.isError) {
    return (
      <Alert
        tone="danger"
        title={m.employer_workspace_app_fit_load_failed()}
        action={<Button size="sm" variant="ghost" onClick={() => matchQuery.refetch()}>{m.employer_workspace_app_fit_retry()}</Button>}
      />
    )
  }
  return <ApplicationMatchView match={match} jobTitle={application.job_title} resetKey={application.public_id} />
}

/**
 * Phần hiển thị của Đánh giá AI từ dữ liệu `{status, analysed_at, error_code, result}` có sẵn
 * (drawer tự tải; trang link chấm nhận kèm dữ liệu trang). `resetKey` đổi thì chạy lại hiệu ứng.
 */
export function ApplicationMatchView({ match, jobTitle, resetKey }) {
  if (match?.status !== 'ready' || !match.result) {
    const description = {
      pending: m.employer_workspace_app_fit_pending(),
      not_consented: m.employer_workspace_app_fit_not_consented(),
      failed: `${m.employer_workspace_app_fit_failed()} ${FAILED_COPY[match?.error_code]?.() || ''}`.trim(),
    }[match?.status]
    return <EmptyState icon={<SparklesIcon />} title={m.employer_workspace_app_tab_ai()} description={description} />
  }

  const { components, skills, requirements = [] } = match.result
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <Verdict key={`v-${resetKey}`} jobTitle={jobTitle} match={match} />
      <Criteria key={`c-${resetKey}`} components={components} />
      <div className={cx('grid items-start gap-4', requirements.length > 0 && '@4xl:grid-cols-2')}>
        <Skills skills={skills} />
        {requirements.length > 0 && <Requirements requirements={requirements} />}
      </div>
      <HowScored />
    </div>
  )
}
