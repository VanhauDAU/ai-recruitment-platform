import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { campaignKeys, createCampaign, getCampaignOptions } from '@/entities/campaign/campaign'
import {
  createSkill,
  employerJobPath,
  getEmployerJob,
  getJobPostingContext,
  jobHoldDescription,
  jobHoldTitle,
  jobKeys,
  jobQueries,
  publishEmployerJob,
  saveEmployerJob,
} from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useSmartBack } from '@/shared/hooks/use-smart-back'
import { getReturnUrl } from '@/shared/lib/return-url'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, LinkButton, SkeletonText } from '@/shared/ui/core'
import { PageHeader } from '@/shared/ui/layout'
import { jobMutationErrorMessage } from '../lib/job-mutation-error'
import JobEditorWorkspace from './JobEditorWorkspace'

/** Trang tạo/sửa tin: tải dữ liệu, lưu nháp/đăng tin và ghép luồng soạn tin. */
export default function EmployerJobEditor({ publicId }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useSession()
  const editing = Boolean(publicId)
  // Mở từ trang khác (vd. chiến dịch) kèm `returnUrl`: lưu xong quay về đúng trang đó.
  const returnUrl = getReturnUrl(searchParams)
  const back = useSmartBack(returnUrl || (editing ? employerJobPath(publicId) : employerAppPath('/tin-tuyen-dung')))
  const campaignFromUrl = searchParams.get('campaign')
  const detailQuery = useQuery({ queryKey: jobKeys.employerDetail(publicId), queryFn: () => getEmployerJob(publicId), enabled: editing })
  const categoriesQuery = useQuery(jobQueries.categories())
  const campaignsQuery = useQuery({ queryKey: campaignKeys.options, queryFn: getCampaignOptions })
  const postingContextQuery = useQuery({ queryKey: jobKeys.postingContext, queryFn: getJobPostingContext })
  const quickCampaign = useMutation({
    mutationFn: createCampaign,
    onSuccess: (campaign) => {
      queryClient.setQueryData(campaignKeys.options, (current = []) => [campaign, ...current])
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      toast.success(m.employer_job_edit_campaign_created())
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })
  const draft = useMutation({
    mutationFn: (payload) => saveEmployerJob(payload, publicId),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
      // Tin thuộc chiến dịch đổi số tin và kế hoạch kích hoạt của chiến dịch đó.
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      toast.success(job.status === 'draft' ? m.employer_job_edit_draft_saved() : m.employer_job_edit_changes_saved())
      navigate(returnUrl || employerJobPath(job.public_id, '/chinh-sua'), { replace: true })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_job_edit_draft_save_failed()), { duration: 5000, id: 'post-job-draft-error' }),
  })
  const publish = useMutation({
    mutationFn: ({ payload, acceptedStatementVersion }) => publishEmployerJob(payload, publicId, acceptedStatementVersion),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      // Chỉ lần đăng đầu là mốc ăn mừng; cập nhật tin đang chạy giữ toast thường.
      if (!publicId || detailQuery.data?.status === 'draft') toast.success(m.employer_job_edit_published(), toastSoundOptions('celebrate'))
      else toast.success(m.employer_job_edit_updated())
      // Vừa đăng/cập nhật: về trang đã mở trình sửa, nếu không thì mở thẻ thông tin để NTD soát lại tin.
      navigate(returnUrl || employerJobPath(job.public_id, '?active_tab=job'), { replace: Boolean(returnUrl) })
    },
    onError: (error) => toast.error(jobMutationErrorMessage(error, m.employer_job_edit_publish_failed()), { duration: 5000, id: 'post-job-submit-error' }),
  })
  const createSkillMutation = useMutation({
    mutationFn: createSkill,
    onSuccess: (skill) => {
      queryClient.setQueryData(jobKeys.skills, (current = []) => (
        current.some((item) => item.id === skill.id) ? current : [...current, skill].sort((left, right) => left.name.localeCompare(right.name, 'vi'))
      ))
    },
  })
  const initialValues = useMemo(() => detailQuery.data || {
    campaign: campaignFromUrl || undefined,
    application_contact: {
      recipient_name: user?.full_name || '',
      phone: user?.phone || '',
      emails: user?.email ? [{ email: user.email }] : [],
    },
  }, [campaignFromUrl, detailQuery.data, user])

  // Bước soạn (AI hoặc form) truyền `onBack` riêng để quay về màn chọn cách tạo tin.
  const renderHeader = (onBack = back) => (
    <PageHeader
      onBack={onBack}
      title={editing ? m.employer_workspace_title_job_edit() : m.employer_workspace_title_job_new()}
      help={[m.employer_page_help_job_form_1(), m.employer_page_help_job_form_2(), m.employer_page_help_job_form_3()]}
      description={detailQuery.data?.title}
    />
  )
  const header = renderHeader()
  if (detailQuery.isLoading || postingContextQuery.isLoading) return <>{header}<SkeletonText lines={10} /></>
  if (detailQuery.isError) return <>{header}<Alert tone="danger" title={m.employer_job_edit_load_failed()} /></>
  // Backend từ chối sửa khi tin đang bị giữ, trừ khi quản trị viên yêu cầu chỉnh sửa.
  const hold = detailQuery.data?.visibility_hold
  if (hold && !hold.editable) {
    return (
      <>
        {header}
        <Alert tone="warning" title={jobHoldTitle(hold)} action={<LinkButton size="sm" to={employerJobPath(publicId)}>{m.employer_job_edit_back_to_detail()}</LinkButton>}>
          {jobHoldDescription(hold)}
        </Alert>
      </>
    )
  }

  const isDraft = !publicId || detailQuery.data?.status === 'draft'
  const mutationError = draft.error || publish.error
  const notices = [
    hold && { key: 'hold', tone: 'warning', title: jobHoldTitle(hold), description: hold.request_note || jobHoldDescription(hold) },
    (categoriesQuery.isError || campaignsQuery.isError || postingContextQuery.isError) && {
      key: 'catalogs', tone: 'warning', title: m.employer_job_edit_catalogs_failed(), description: m.employer_job_edit_catalogs_failed_hint(),
    },
    mutationError && {
      key: 'save', tone: 'danger', title: m.employer_job_form_save_failed(), description: jobMutationErrorMessage(mutationError, m.employer_job_edit_save_failed()),
    },
  ]
  const withAttribution = (payload, generationId) => (!publicId && generationId ? { ...payload, ai_generation_public_id: generationId } : payload)

  return (
    <>
      <JobEditorWorkspace
        renderHeader={renderHeader}
        initialValues={initialValues}
        isEditing={editing}
        campaigns={campaignsQuery.data || []}
        categories={categoriesQuery.data || []}
        postingContext={postingContextQuery.data}
        defaultDeadlineDays={editing ? null : postingContextQuery.data?.default_deadline_days ?? 30}
        maxDeadlineDays={postingContextQuery.data?.max_deadline_days ?? 90}
        isDraft={isDraft}
        requiresNewCredit={isDraft}
        submitLabel={isDraft ? m.employer_job_form_post() : m.employer_job_form_save_and_update()}
        submitting={draft.isPending || publish.isPending}
        savedAt={draft.isSuccess ? draft.submittedAt : 0}
        notices={notices}
        serverError={mutationError}
        creatingCampaign={quickCampaign.isPending}
        onCreateCampaign={(name) => quickCampaign.mutateAsync({ name, activate: true })}
        onCreateSkill={(name) => createSkillMutation.mutateAsync(name)}
        onSaveDraft={(payload, generationId) => draft.mutate(withAttribution(payload, generationId))}
        onPublish={(payload, generationId, acceptedStatementVersion) => publish.mutate({ payload: withAttribution(payload, generationId), acceptedStatementVersion })}
      />
    </>
  )
}
