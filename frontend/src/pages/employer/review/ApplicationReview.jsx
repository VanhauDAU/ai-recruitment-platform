import { useQuery } from '@tanstack/react-query'
import { ClipboardCheckIcon, LinkIcon, LockIcon } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { applicationKeys, getPublicApplicationReview, getPublicApplicationReviewCvFile } from '@/entities/application/application'
import { ExtractedProfile } from '@/entities/application/job-fit'
import { CvDocumentPreview, UploadedCvPages } from '@/entities/cv/cv'
import { ReviewScorecardForm } from '@/features/employer/candidate/submit-application-review'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { EmptyState, Segmented, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { useCvZoom } from '@/widgets/employer/application-workspace'
import '@/shared/ui/theme/workspace-utilities.css'

function Frame({ children }) {
  return <main className="min-h-dvh bg-canvas px-4 py-5 text-fg sm:px-6"><div className="mx-auto flex max-w-6xl flex-col gap-4">{children}</div></main>
}

/**
 * Trang công khai sau link mời đánh giá: CV gốc (bản dựng hoặc tệp tải lên) và hồ sơ trích
 * xuất, cùng phiếu chấm. Link gắn vòng phỏng vấn chỉ nhận phiếu sau khi buổi kết thúc.
 */
export default function ApplicationReview() {
  const { token } = useParams()
  const query = useQuery({
    queryKey: applicationKeys.publicReview(token),
    queryFn: () => getPublicApplicationReview(token),
    retry: false,
    refetchOnWindowFocus: false,
  })
  const data = query.data
  const [view, setView] = useState('cv')
  const { containerRef, zoom } = useCvZoom(Boolean(data?.cv?.template_renderer_key), token)

  if (query.isPending) return <Frame><SkeletonText lines={12} /></Frame>
  if (query.isError) {
    return (
      <Frame>
        <EmptyState
          className="mt-10"
          icon={<LinkIcon />}
          title={m.employer_job_review_invalid_title()}
          description={m.employer_job_review_invalid_subtitle()}
        />
      </Frame>
    )
  }

  const hasCv = data.has_source_file || Boolean(data.cv?.template_renderer_key)
  // Không có CV xem được (hiếm) thì hiện thẳng hồ sơ trích xuất.
  const showProfile = Boolean(data.profile) && (view === 'profile' || !hasCv)

  return (
    <Frame>
      <header className="rounded-xl border border-line bg-surface p-5">
        <p className="m-0 text-xs font-semibold text-brand-strong">{m.employer_job_review_invite({ company: data.company_name })}</p>
        <h1 className="m-0 mt-1 text-xl font-semibold">{data.candidate_name} — {data.job_title}</h1>
        {data.interview && (
          <p className="m-0 mt-1 text-sm font-medium">
            {m.interview_public_round({ round: data.interview.round_name || m.interview_title(), time: formatDateTime(data.interview.starts_at) })}
          </p>
        )}
        <p className="m-0 mt-1 text-xs text-fg-subtle">{m.employer_job_review_sent_to({ name: data.reviewer_name, date: formatDateTime(data.expires_at) })}</p>
        {data.message && <p className="m-0 mt-3 rounded-lg bg-subtle p-3 text-sm text-fg-muted">“{data.message}”</p>}
        <p className="m-0 mt-3 flex items-center gap-1.5 text-xs text-fg-subtle">
          <LockIcon aria-hidden className="size-3.5" /> {m.employer_job_review_private({ company: data.company_name })}
        </p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section aria-label={m.employer_job_review_cv_aria()} className="min-w-0 overflow-hidden rounded-xl border border-line bg-subtle lg:col-span-8">
          {hasCv && data.profile && (
            <div className="flex justify-end border-b border-line bg-surface px-3 py-2">
              <Segmented
                size="sm"
                aria-label={m.employer_workspace_app_mode_aria()}
                value={view}
                onChange={setView}
                options={[
                  { value: 'cv', label: m.employer_workspace_app_mode_cv() },
                  { value: 'profile', label: m.employer_workspace_app_mode_profile() },
                ]}
              />
            </div>
          )}
          {showProfile ? (
            <div className="m-3 rounded-lg bg-surface p-5"><ExtractedProfile profile={data.profile} /></div>
          ) : data.has_source_file ? (
            <UploadedCvPages
              source={{ queryKey: applicationKeys.publicReviewCvFile(token), load: () => getPublicApplicationReviewCvFile(token) }}
              title={data.submitted_cv_title || data.candidate_name}
              style={{ height: 'clamp(480px, calc(100dvh - 200px), 1100px)' }}
            />
          ) : data.cv?.template_renderer_key ? (
            <div ref={containerRef} className="flex w-full justify-center p-3">
              <div className="h-fit overflow-hidden rounded-sm bg-white shadow-overlay" style={{ zoom }}>
                <CvDocumentPreview
                  document={{
                    schema_version: data.cv.schema_version,
                    content_json: data.cv.content_json,
                    layout_json: data.cv.layout_json,
                    style_json: data.cv.style_json,
                  }}
                  rendererKey={data.cv.template_renderer_key}
                  assets={data.cv.assets}
                  editorChrome={false}
                />
              </div>
            </div>
          ) : <EmptyState title={m.employer_job_review_no_preview()} />}
        </section>
        <Panel
          as="aside"
          className="lg:col-span-4"
          title={(
            <span className="inline-flex items-center gap-2">
              <ClipboardCheckIcon aria-hidden className="size-4 text-brand-strong" /> {m.employer_job_review_scorecard()}
            </span>
          )}
        >
          {data.interview && !data.interview.can_review ? (
            <p className="m-0 rounded-lg bg-subtle p-3 text-sm text-fg-muted">
              {data.interview.accepted && !data.interview.ended ? m.interview_public_before() : m.interview_public_closed()}
            </p>
          ) : <ReviewScorecardForm token={token} review={data.review} />}
        </Panel>
      </div>
    </Frame>
  )
}
