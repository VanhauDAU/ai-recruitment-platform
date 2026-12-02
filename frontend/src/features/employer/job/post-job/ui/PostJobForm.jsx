import { useQuery } from '@tanstack/react-query'
import { EyeIcon, SaveIcon, SendIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FormProvider, useFormState } from 'react-hook-form'
import { getJobBenefits, getJobLanguages, getSkills, jobKeys } from '@/entities/job/job'
import { getProvinces } from '@/entities/system/location'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { applyServerErrors } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Checkbox, FormField, Sheet } from '@/shared/ui/core'
import { Panel, StickyActions } from '@/shared/ui/layout'
import { scrollToSection } from '../lib/scroll-to-section'
import { firstError, JOB_FORM_SECTIONS, sectionOfField } from '../model/form-sections'
import { buildJobPayload, createAiJobFormPatch } from '../model/job-form-values'
import { postingQuotaNotice } from '../model/posting-quota'
import ApplicationInfoFields from './ApplicationInfoFields'
import AutomaticApplicationStatusFields from './AutomaticApplicationStatusFields'
import CandidateExpectationFields from './CandidateExpectationFields'
import FormNotices from './FormNotices'
import JobDescriptionFields from './JobDescriptionFields'
import JobFormProgress from './JobFormProgress'
import JobGeneralFields from './JobGeneralFields'
import LiveJobFormPreview from './LiveJobFormPreview'

// Tên trường của API khác tên ô trong form.
const SERVER_FIELD_ALIASES = { job_locations: 'work_areas', job_skills: 'required_skill_ids', job_benefits: 'benefit_ids' }

function DirtyStatus() {
  const { isDirty } = useFormState()
  return isDirty ? m.employer_job_form_unsaved_changes() : null
}

/**
 * Form tin tuyển dụng (react-hook-form; `form` do nơi dùng tạo bằng `useAppForm`). Bốn phần
 * trong Panel, mục lục tiến độ, một vùng thông báo đầu form, thanh lưu dính đáy. Bản xem
 * trước là cột phải từ 1536px, nhỏ hơn mở bằng nút "Xem trước".
 * `notices`: thông báo của nơi dùng (lỗi lưu, tin bị giữ…) gộp chung vùng thông báo.
 */
export default function PostJobForm({
  form,
  aiSuggestion,
  aiSuggestionKey,
  initialValues,
  campaigns = [],
  categories = [],
  postingContext,
  maxDeadlineDays,
  isDraft,
  requiresNewCredit,
  submitLabel,
  submitting,
  notices = [],
  serverError,
  creatingCampaign,
  onCreateCampaign,
  onCreateSkill,
  onSaveDraft,
  onPublish,
}) {
  const appliedSuggestion = useRef(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const provincesQuery = useQuery({ queryKey: ['locations', 'provinces'], queryFn: getProvinces })
  const benefitsQuery = useQuery({ queryKey: jobKeys.benefits, queryFn: getJobBenefits })
  const languagesQuery = useQuery({ queryKey: jobKeys.languages, queryFn: getJobLanguages })
  const skillsQuery = useQuery({ queryKey: jobKeys.skills, queryFn: () => getSkills() })
  const showsPreviewColumn = useMediaQuery('(min-width: 1536px)')
  // Đăng tin công khai cần chấp nhận cam kết đang có hiệu lực ở backend.
  const statement = postingContext?.responsibility_statement
  // Danh mục kỹ năng chỉ tải 100 mục đầu: kỹ năng của tin đang sửa hoặc AI gợi ý nằm ngoài
  // đó vẫn cần tên để ô chọn không hiện ID.
  const skills = useMemo(() => {
    const byId = new Map((skillsQuery.data || []).map((item) => [item.id, item]))
    ;[...(initialValues?.job_skills || []), ...(aiSuggestion?.job_skills || [])].forEach((item) => {
      if (item.skill != null && item.skill_name && !byId.has(item.skill)) byId.set(item.skill, { id: item.skill, name: item.skill_name })
    })
    return [...byId.values()]
  }, [skillsQuery.data, initialValues, aiSuggestion])

  // Gợi ý AI vá vào form rồi coi là mốc gốc: chưa tính là thay đổi chưa lưu.
  useEffect(() => {
    if (!aiSuggestion || !aiSuggestionKey || appliedSuggestion.current === aiSuggestionKey) return
    appliedSuggestion.current = aiSuggestionKey
    form.reset({ ...form.getValues(), ...createAiJobFormPatch(aiSuggestion) })
  }, [aiSuggestion, aiSuggestionKey, form])

  // Lỗi từng trường của máy chủ gán vào đúng ô và cuộn tới phần đầu tiên bị lỗi.
  useEffect(() => {
    if (!serverError) return
    const [name] = applyServerErrors(form, serverError, { aliases: SERVER_FIELD_ALIASES })
    if (name) scrollToSection(sectionOfField(name))
  }, [form, serverError])

  const submit = form.handleSubmit(
    (values) => onPublish(buildJobPayload(values), isDraft ? statement?.version : undefined),
    (errors) => {
      const error = firstError(errors)
      if (error?.section) scrollToSection(error.section)
      message.warning(error?.message || m.employer_job_form_complete_required(), { duration: 5000, id: 'post-job-validation-error' })
    },
  )
  const catalogFailed = benefitsQuery.isError || languagesQuery.isError || skillsQuery.isError
  const allNotices = [
    ...notices,
    catalogFailed && { key: 'catalogs', tone: 'warning', title: m.employer_job_form_catalogs_failed(), description: m.employer_job_form_catalogs_failed_hint() },
    requiresNewCredit && postingQuotaNotice(postingContext),
  ]
  const preview = (
    <LiveJobFormPreview
      categories={categories}
      campaigns={campaigns}
      benefits={benefitsQuery.data || []}
      companyName={initialValues?.company_name}
      provinces={provincesQuery.data || []}
      skills={skills}
      languages={languagesQuery.data || []}
    />
  )
  const panels = {
    general: <JobGeneralFields categories={categories} />,
    description: <JobDescriptionFields provinces={provincesQuery.data || []} benefits={benefitsQuery.data || []} />,
    expectations: <CandidateExpectationFields skills={skills} languages={languagesQuery.data || []} onCreateSkill={onCreateSkill} />,
    application: (
      <>
        <ApplicationInfoFields campaigns={campaigns} creatingCampaign={creatingCampaign} maxDeadlineDays={maxDeadlineDays} onCreateCampaign={onCreateCampaign} />
        <AutomaticApplicationStatusFields />
      </>
    ),
  }

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit} className="grid min-w-0 items-start gap-4 xl:grid-cols-[220px_minmax(0,1fr)] 2xl:grid-cols-[220px_minmax(0,1fr)_380px]">
        <JobFormProgress />
        <div className="flex min-w-0 flex-col gap-4">
          <FormNotices items={allNotices} />
          {JOB_FORM_SECTIONS.map((section, index) => (
            <div key={section.key} id={section.key} className="scroll-mt-4">
              <Panel title={`${index + 1}. ${section.title()}`} bodyClassName="flex flex-col gap-4">{panels[section.key]}</Panel>
            </div>
          ))}
          {isDraft && (statement ? (
            <FormField
              name="responsibility_accepted"
              valueProp="checked"
              rules={{ validate: (accepted) => Boolean(accepted) || m.employer_job_form_commitment_required() }}
            >
              <Checkbox>{statement.text}</Checkbox>
            </FormField>
          ) : <p className="m-0 text-sm text-danger">{m.employer_job_form_commitment_failed()}</p>)}
          <StickyActions status={<DirtyStatus />}>
            {!showsPreviewColumn && (
              <Button variant="ghost" icon={<EyeIcon aria-hidden />} onClick={() => setPreviewOpen(true)}>{m.employer_job_form_preview()}</Button>
            )}
            <Button icon={<SaveIcon aria-hidden />} loading={submitting} onClick={() => onSaveDraft(buildJobPayload(form.getValues()))}>
              {isDraft ? m.employer_job_form_save_draft() : m.employer_job_form_save_changes()}
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<SendIcon aria-hidden />}
              loading={submitting}
              disabled={(requiresNewCredit && postingContext && !postingContext.job_postable) || (isDraft && !statement)}
            >
              {submitLabel || (isDraft ? m.employer_job_form_post() : m.employer_job_form_save_and_update())}
            </Button>
          </StickyActions>
        </div>
        {showsPreviewColumn && <div className="sticky top-4 flex max-h-[calc(var(--workspace-viewport,100vh)-2rem)] min-h-0 flex-col">{preview}</div>}
      </form>
      {!showsPreviewColumn && (
        <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} size="md" flush title={m.employer_job_form_preview()}>
          {previewOpen && preview}
        </Sheet>
      )}
    </FormProvider>
  )
}
