import { CalendarIcon, ClockIcon, ExternalLinkIcon, MapPinIcon, MoreHorizontalIcon, PencilIcon, RefreshCwIcon, ZapIcon } from 'lucide-react'
import { jobEditItem, jobMenuItems } from '@/features/employer/job/manage-job'
import {
  canExtendJob,
  isJobHeld,
  jobDeadlineMeta,
  jobDisplayTitle,
  JobStatusBadge,
  publicJobUrl,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { cx } from '@/shared/lib/cx'
import { formatDate } from '@/shared/lib/format'
import { withReturnUrl } from '@/shared/lib/return-url'
import { Button, IconButton, LinkButton, Menu, TextLink } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { PageHeader } from '@/shared/ui/layout'

const HINT_TONES = { danger: 'text-danger', warning: 'text-warning' }

function Meta({ job }) {
  const deadline = jobDeadlineMeta(job)
  const provinces = [...new Set((job.job_locations || []).map((item) => item.province_name).filter(Boolean))]
  const postedAt = job.status !== 'draft' && (job.first_approved_at || job.published_at)
  return (
    <>
      {job.code && <CodeBadge code={job.code} label={m.ui_code_job()} />}
      {job.campaign && job.campaign_name ? (
        <TextLink
          aria-label={m.employer_job_header_open_campaign({ name: job.campaign_name })}
          to={employerAppPath(`/chien-dich/${job.campaign}?active_tab=job`)}
          className="inline-flex max-w-72 items-center gap-1"
        >
          <ZapIcon aria-hidden /><span className="truncate">{job.campaign_name}</span>
        </TextLink>
      ) : (
        <span className="inline-flex items-center gap-1"><ZapIcon aria-hidden />{m.employer_job_header_no_campaign()}</span>
      )}
      {provinces.length > 0 && <span className="inline-flex items-center gap-1"><MapPinIcon aria-hidden />{provinces.join(', ')}</span>}
      <span className="inline-flex flex-wrap items-center gap-1">
        <CalendarIcon aria-hidden />
        {m.employer_job_header_deadline({ date: deadline.date || m.employer_job_header_deadline_not_set() })}
        {job.status === 'active' && <span className={cx('font-medium', HINT_TONES[deadline.tone])}>· {deadline.hint}</span>}
      </span>
      {postedAt && <span className="inline-flex items-center gap-1"><ClockIcon aria-hidden />{m.employer_job_header_posted({ date: formatDate(postedAt) })}</span>}
    </>
  )
}

/** Đầu trang chi tiết tin: tiêu đề, trạng thái, thông tin ngắn và các thao tác với tin. */
/** `returnUrl`: trang đã mở tin này (vd. chiến dịch); quay lại về đó và sửa tin xong cũng về lại đây. */
export default function JobDetailHeader({ job, actions, onDeadlineAction, returnUrl = '' }) {
  const here = useCurrentUrl()
  // Backend từ chối sửa, gia hạn và mở lại khi tin đang bị giữ.
  const held = isJobHeld(job)
  const edit = jobEditItem(job)
  const publicUrl = publicJobUrl(job)
  const deadlineAction = !held && (job.status === 'closed' ? 'reopen' : job.status === 'active' && job.is_expired && canExtendJob(job) ? 'extend' : null)
  const menuItems = jobMenuItems(job, actions, { withLinks: false })

  return (
    <PageHeader
      back={returnUrl || employerAppPath('/tin-tuyen-dung')}
      backLabel={returnUrl ? m.ui_back() : m.employer_job_detail_back_to_jobs()}
      title={jobDisplayTitle(job)}
      badge={<JobStatusBadge job={job} />}
      meta={<Meta job={job} />}
      actions={(
        <>
          {publicUrl && <LinkButton href={publicUrl} icon={<ExternalLinkIcon aria-hidden />}>{m.employer_job_cv_view_posting()}</LinkButton>}
          {edit && <LinkButton to={returnUrl ? withReturnUrl(edit.to, here) : edit.to} icon={<PencilIcon aria-hidden />}>{edit.label}</LinkButton>}
          {deadlineAction && (
            <Button variant="primary" icon={<RefreshCwIcon aria-hidden />} onClick={() => onDeadlineAction(deadlineAction)}>
              {deadlineAction === 'reopen' ? m.employer_job_header_reopen() : m.employer_job_list_extend()}
            </Button>
          )}
          {menuItems.length > 0 && (
            <Menu
              items={menuItems}
              trigger={(
                <IconButton variant="secondary" label={m.employer_job_header_more_actions()} disabled={actions.isBusy(job)}>
                  <MoreHorizontalIcon aria-hidden />
                </IconButton>
              )}
            />
          )}
        </>
      )}
    />
  )
}
