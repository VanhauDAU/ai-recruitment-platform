import {
  ArrowLeftRightIcon,
  BanIcon,
  BriefcaseBusinessIcon,
  FileTextIcon,
  InfoIcon,
  PencilLineIcon,
  RotateCwIcon,
  SparklesIcon,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { loopSoundEffect, playSoundEffect, preloadSoundEffect } from '@/shared/lib/sound-player'
import { Alert, Badge, Button } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import {
  cancelJobAiGeneration,
  createJobAiGeneration,
  getJobAiGeneration,
} from '../api/job-ai-generation.api'
import { jobAiGenerationKeys } from '../api/job-ai-generation.keys'
import {
  buildGenerationPayload,
  getGenerationContextSubject,
  getGenerationErrorCopy,
  getGenerationListFieldError,
  getGenerationPhaseCopy,
  getGenerationWarningCopy,
  isGenerationActive,
} from '../model/generation'
import AiGenerationStage from './AiGenerationStage'
import { AiGenerationGuide, GuidedBriefFields, PastedJdField } from './GenerationInputFields'
import './ai-job-generation.css'

const BRIEF_LIST_FIELDS = ['responsibilities', 'requirements', 'preferred_skills', 'benefits']

function resolveFailureCopy(createError, requestError, generation) {
  if (createError) {
    return {
      title: m.employer_job_ai_title_failed(),
      description: getApiErrorMessage(createError, m.employer_job_ai_check_and_retry()),
    }
  }
  if (requestError) {
    return {
      title: m.employer_job_ai_update_failed(),
      description: getApiErrorMessage(requestError, m.employer_job_ai_retry_or_manual()),
    }
  }
  if (generation.status === 'failed') {
    return {
      title: m.employer_job_ai_title_failed(),
      description: getGenerationErrorCopy(generation.error_code),
    }
  }
  return null
}

export default function AiJobGenerationPanel({
  draft,
  generationPublicId,
  mode,
  onChooseAnother,
  onDraftChange,
  onGenerationChange,
  onSuggestionReady,
  onUseManual,
}) {
  const queryClient = useQueryClient()
  const [createdGeneration, setCreatedGeneration] = useState(null)
  const appliedGenerationRef = useRef(null)
  const observedActiveRef = useRef(false)
  const generationQuery = useQuery({
    queryKey: jobAiGenerationKeys.detail(generationPublicId),
    queryFn: () => getJobAiGeneration(generationPublicId),
    enabled: Boolean(generationPublicId),
    retry: false,
    refetchInterval: (query) => (isGenerationActive(query.state.data) ? 1500 : false),
  })
  const generation = generationQuery.data
    || (createdGeneration?.public_id === generationPublicId ? createdGeneration : null)
  const listErrors = useMemo(() => (
    mode === 'ai_brief'
      ? BRIEF_LIST_FIELDS.map((field) => getGenerationListFieldError(draft[field])).filter(Boolean)
      : []
  ), [draft, mode])
  const canGenerate = mode === 'jd_text'
    ? Boolean(draft.source_text?.trim())
    : Boolean(draft.position?.trim()) && listErrors.length === 0

  const createMutation = useMutation({
    mutationFn: () => createJobAiGeneration(buildGenerationPayload(mode, draft)),
    onSuccess: (result) => {
      setCreatedGeneration(result)
      onGenerationChange(result.public_id)
    },
  })
  const cancelMutation = useMutation({
    mutationFn: () => cancelJobAiGeneration(generationPublicId),
    onSuccess: (result) => {
      setCreatedGeneration(result)
      queryClient.setQueryData(jobAiGenerationKeys.detail(generationPublicId), result)
    },
  })

  const error = createMutation.error || generationQuery.error || cancelMutation.error
  const effectiveGeneration = generation || (
    createMutation.error ? { status: 'failed', phase: 'failed' } : { status: 'queued', phase: 'queued' }
  )
  const isStatusView = Boolean(generationPublicId || createMutation.isPending || createMutation.error)
  const activeGeneration = isStatusView && !error && isGenerationActive(effectiveGeneration)

  useEffect(() => {
    if (activeGeneration) observedActiveRef.current = true
  }, [activeGeneration])
  useEffect(() => (activeGeneration ? loopSoundEffect('aiScan') : undefined), [activeGeneration])
  useEffect(() => {
    if (generation?.status !== 'completed' || !generation.suggestion || appliedGenerationRef.current === generation.public_id) return
    appliedGenerationRef.current = generation.public_id
    if (observedActiveRef.current) {
      observedActiveRef.current = false
      playSoundEffect('aiResult')
    }
    onSuggestionReady(generation)
  }, [generation, onSuggestionReady])

  function generate() {
    if (!canGenerate || createMutation.isPending) return
    appliedGenerationRef.current = null
    observedActiveRef.current = true
    setCreatedGeneration(null)
    preloadSoundEffect('aiScan')
    preloadSoundEffect('aiResult')
    createMutation.mutate()
  }

  function returnToInputs() {
    createMutation.reset()
    cancelMutation.reset()
    setCreatedGeneration(null)
    if (generationPublicId) onGenerationChange(null)
  }

  async function leaveGeneration(callback, completedGeneration = null) {
    if (generationPublicId && isGenerationActive(generation)) {
      try {
        await cancelMutation.mutateAsync()
      } catch {}
    }
    callback(completedGeneration)
  }

  if (generation?.status === 'completed' && generation.suggestion) return null
  const modeLabel = mode === 'ai_brief' ? m.employer_job_ai_mode_brief() : m.employer_job_ai_mode_jd()

  if (!isStatusView) {
    const readinessStatus = listErrors.length > 0
      ? m.employer_job_ai_status_fix_errors()
      : canGenerate
        ? m.employer_job_ai_status_ready()
        : mode === 'jd_text' ? m.employer_job_ai_status_need_jd() : m.employer_job_ai_status_need_position()

    return (
      <section className="ajg-input-shell" aria-label={m.employer_job_ai_panel_aria()}>
        <div className="ajg-intro">
          <div className="ajg-intro__main">
            <div className="ajg-intro__badges">
              <Badge tone="brand" icon={<SparklesIcon aria-hidden="true" />}>{m.employer_job_ai_tag()}</Badge>
              <Badge variant="outline">{modeLabel}</Badge>
            </div>
            <h2 className="ajg-intro__title">{m.employer_job_ai_title_create()}</h2>
            <p className="ajg-intro__desc">{mode === 'ai_brief' ? m.employer_job_ai_intro_brief() : m.employer_job_ai_intro_jd()}</p>
          </div>
          <div className="ajg-intro__aside">
            <span className="ajg-intro__art" aria-hidden="true">
              <img src={`/images/employer/job-mode/${mode === 'ai_brief' ? 'ai-brief' : 'jd-text'}.webp`} alt="" width={168} height={126} decoding="async" />
            </span>
            <Button icon={<ArrowLeftRightIcon aria-hidden="true" />} loading={cancelMutation.isPending} onClick={() => leaveGeneration(onChooseAnother)}>
              {m.employer_job_ai_change_mode()}
            </Button>
          </div>
        </div>
        <div className="ajg-grid">
          <form noValidate className="flex min-w-0 flex-col gap-4" onSubmit={(event) => { event.preventDefault(); generate() }}>
            {mode === 'ai_brief' ? <GuidedBriefFields draft={draft} onDraftChange={onDraftChange} /> : <PastedJdField draft={draft} onDraftChange={onDraftChange} />}
            <StickyActions status={readinessStatus}>
              <Button onClick={() => leaveGeneration(onUseManual)}>{m.employer_job_ai_switch_manual()}</Button>
              <Button type="submit" variant="primary" icon={<SparklesIcon aria-hidden="true" />} disabled={!canGenerate}>{m.employer_job_ai_generate()}</Button>
            </StickyActions>
          </form>
          <AiGenerationGuide />
        </div>
      </section>
    )
  }

  const failed = Boolean(error) || effectiveGeneration.status === 'failed'
  const cancelled = !failed && effectiveGeneration.status === 'cancelled'
  const terminalFailure = failed || cancelled
  const failure = resolveFailureCopy(createMutation.error, error, effectiveGeneration)
  const warnings = effectiveGeneration.warnings || []
  const phaseLabel = getGenerationPhaseCopy(effectiveGeneration.phase, effectiveGeneration.status)
  const ContextIcon = mode === 'jd_text' ? FileTextIcon : BriefcaseBusinessIcon

  return (
    <div className="ajg-status-wrap">
      <section
        aria-label={m.employer_job_ai_panel_aria()}
        className={cx('ajg-status-card', failed && 'ajg-status-card--failed', cancelled && 'ajg-status-card--cancelled')}
      >
        <div className="ajg-context">
          <div className="ajg-context__lead">
            <span className="ajg-context__icon" aria-hidden="true"><ContextIcon /></span>
            <span className="ajg-context__meta">
              <span className="ajg-context__overline">{`${m.employer_job_ai_tag()} · ${modeLabel}`}</span>
              <strong className="ajg-context__subject">{getGenerationContextSubject(mode, draft)}</strong>
            </span>
          </div>
          <Badge tone={failed ? 'danger' : cancelled ? 'warning' : 'brand'}>
            {failed ? m.employer_job_ai_badge_failed() : cancelled ? m.employer_job_ai_badge_cancelled() : phaseLabel}
          </Badge>
        </div>

        <div className="ajg-body">
          <AiGenerationStage generation={effectiveGeneration} hasError={Boolean(error)} />
          {(failure || warnings.length > 0) && (
            <Alert tone={failure ? 'danger' : 'warning'} title={failure?.title || m.employer_job_ai_review_needed()}>
              {failure?.description && <p className="m-0">{failure.description}</p>}
              {warnings.length > 0 && (
                <>
                  {failure && <p className="m-0 mt-2 font-semibold text-fg">{m.employer_job_ai_review_needed()}</p>}
                  <ul className="m-0 list-disc pl-5">{warnings.map((warning) => <li key={warning}>{getGenerationWarningCopy(warning)}</li>)}</ul>
                </>
              )}
            </Alert>
          )}
        </div>

        <div className="ajg-footer">
          <p className="ajg-footer__note"><InfoIcon aria-hidden="true" /><span>{m.employer_job_ai_footer_note()}</span></p>
          <div className="ajg-footer__actions">
            {terminalFailure && (
              <Button variant="ghost" icon={<PencilLineIcon aria-hidden="true" />} onClick={returnToInputs}>{m.employer_job_ai_edit_inputs()}</Button>
            )}
            {effectiveGeneration.status !== 'completed' && (
              <Button loading={cancelMutation.isPending} onClick={() => leaveGeneration(onUseManual)}>{m.employer_job_ai_switch_manual()}</Button>
            )}
            {terminalFailure && (
              <Button variant="primary" icon={<RotateCwIcon aria-hidden="true" />} loading={createMutation.isPending} disabled={!canGenerate} onClick={generate}>
                {m.employer_job_ai_retry()}
              </Button>
            )}
            {activeGeneration && (
              <Button danger icon={<BanIcon aria-hidden="true" />} loading={cancelMutation.isPending} onClick={() => cancelMutation.mutate()}>
                {m.employer_job_ai_cancel_generation()}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
