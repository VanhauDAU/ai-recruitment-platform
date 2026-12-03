import { useCallback, useEffect, useMemo, useState } from 'react'
import { useFormState } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { AI_JOB_MODES, AiJobGenerationPanel } from '@/features/employer/job/generate-job-post'
import { createJobFormValues, PostJobForm } from '@/features/employer/job/post-job'
import { m } from '@/shared/config/i18n'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { useAppForm } from '@/shared/lib/forms'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import JobCreationModeChooser from './JobCreationModeChooser'

const EMPTY_DRAFTS = {
  ai_brief: { position: '', position_level: undefined, employment_type: undefined, work_types: [], responsibilities: '', requirements: '', preferred_skills: '', notes: '' },
  jd_text: { source_text: '' },
}

/**
 * Luồng tạo/sửa tin: chọn cách tạo (thủ công, AI từ brief, AI từ JD) → AI soạn → form.
 * Cách tạo và mã lần tạo AI nằm trên URL (`mode`, `generation`) để tải lại vẫn tiếp tục.
 * `form` (react-hook-form) sống ở đây để đổi cách tạo thì đặt lại được. `renderHeader(onBack)`
 * vẽ đầu trang: khi đang soạn tin mới, "Quay lại" về màn chọn cách tạo (cách tạo đổi URL bằng
 * replace nên lùi lịch sử sẽ rời hẳn trang).
 */
export default function JobEditorWorkspace({
  initialValues,
  isEditing = false,
  defaultDeadlineDays,
  onPublish,
  onSaveDraft,
  savedAt = 0,
  renderHeader,
  ...formProps
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialFormValues = useMemo(
    () => createJobFormValues(initialValues, { defaultDeadlineDays }),
    [defaultDeadlineDays, initialValues],
  )
  const form = useAppForm({ defaultValues: initialFormValues })
  const { isDirty } = useFormState({ control: form.control })
  const [drafts, setDrafts] = useState(EMPTY_DRAFTS)
  const [generatedResult, setGeneratedResult] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const requestedMode = searchParams.get('mode')
  const mode = isEditing
    ? 'manual'
    : requestedMode === 'manual' || AI_JOB_MODES.has(requestedMode) ? requestedMode : null
  const generationPublicId = isEditing ? null : searchParams.get('generation')
  const completed = generatedResult?.status === 'completed'
  const showsForm = mode === 'manual' || completed
  const attributedGenerationId = completed ? generatedResult.public_id : null

  const setUrlState = useCallback((updates) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      Object.entries(updates).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
      return next
    }, { replace: true })
  }, [setSearchParams])

  const chooseMode = (nextMode) => {
    setGeneratedResult(null)
    setUrlState({ mode: nextMode, generation: null })
  }

  const returnToChooser = () => {
    const reset = () => {
      form.reset(initialFormValues)
      setGeneratedResult(null)
      setUrlState({ mode: null, generation: null })
    }
    if (!isDirty && !generatedResult) {
      setUrlState({ mode: null, generation: null })
      return
    }
    requestConfirmation({
      title: m.employer_job_mode_change_title(),
      description: m.employer_job_mode_change_description(),
      confirmText: m.employer_job_mode_change_confirm(),
      cancelText: m.employer_job_mode_change_cancel(),
      onConfirm: reset,
    })
  }

  const handleSuggestionReady = useCallback((generation) => {
    setGeneratedResult((current) => (current?.public_id === generation.public_id ? current : generation))
  }, [])

  const switchToManual = (generation) => {
    const completedGeneration = generation?.status === 'completed' ? generation : null
    setGeneratedResult(completedGeneration)
    setUrlState({ mode: 'manual', generation: completedGeneration?.public_id || null })
  }

  // Lưu nháp thành công giữ nguyên trang: giá trị vừa lưu thành mốc "không có thay đổi".
  useEffect(() => {
    if (savedAt) form.reset(form.getValues())
  }, [form, savedAt])

  const currentDraft = drafts[mode] || EMPTY_DRAFTS.ai_brief
  // Brief AI đã gõ nhưng chưa tạo chỉ sống trong state; kết quả đã tạo khôi phục được qua URL.
  const hasUnsentBrief = AI_JOB_MODES.has(mode) && !generationPublicId
    && JSON.stringify(currentDraft) !== JSON.stringify(EMPTY_DRAFTS[mode] || EMPTY_DRAFTS.ai_brief)
  useUnsavedChanges((showsForm && isDirty) || hasUnsentBrief)

  return (
    <>
      {renderHeader?.(mode && !isEditing ? returnToChooser : undefined)}
      {!mode && <JobCreationModeChooser onChoose={chooseMode} />}
      {AI_JOB_MODES.has(mode) && !completed && (
        <AiJobGenerationPanel
          draft={currentDraft}
          generationPublicId={generationPublicId}
          mode={mode}
          onChooseAnother={returnToChooser}
          onDraftChange={(nextDraft) => setDrafts((current) => ({ ...current, [mode]: nextDraft }))}
          onGenerationChange={(publicId) => setUrlState({ generation: publicId })}
          onSuggestionReady={handleSuggestionReady}
          onUseManual={switchToManual}
        />
      )}
      {showsForm && (
        <PostJobForm
          {...formProps}
          form={form}
          initialValues={initialValues}
          aiSuggestion={generatedResult?.suggestion}
          aiSuggestionKey={generatedResult?.public_id}
          onSaveDraft={(payload) => onSaveDraft(payload, attributedGenerationId)}
          onPublish={(payload, acceptedStatementVersion) => onPublish(payload, attributedGenerationId, acceptedStatementVersion)}
        />
      )}
      {confirmationModal}
    </>
  )
}
