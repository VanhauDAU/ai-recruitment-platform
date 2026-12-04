import { useQuery } from '@tanstack/react-query'
import { ClipboardCheckIcon, EyeOffIcon, LinkIcon } from 'lucide-react'
import { useParams } from 'react-router'
import { applicationKeys, getPublicApplicationReview } from '@/entities/application/application'
import { ExtractedProfile } from '@/entities/application/job-fit'
import { CvDocumentPreview } from '@/entities/cv/cv'
import { ReviewScorecardForm } from '@/features/employer/candidate/submit-application-review'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { EmptyState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { useCvZoom } from '@/widgets/employer/application-workspace'
import '@/shared/ui/theme/workspace-utilities.css'

function Frame({ children }) {
  return <main className="min-h-dvh bg-canvas px-4 py-5 text-fg sm:px-6"><div className="mx-auto flex max-w-6xl flex-col gap-4">{children}</div></main>
}

/** Trang công khai sau link mời đánh giá: CV đã ẩn danh tính và phiếu chấm (kèm vòng phỏng vấn nếu link gắn vòng). */
export default function ApplicationReview() {
  const { token } = useParams()
  const query = useQuery({
    queryKey: applicationKeys.publicReview(token),
    queryFn: () => getPublicApplicationReview(token),
    retry: false,
    refetchOnWindowFocus: false,
  })
  const data = query.data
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
          <EyeOffIcon aria-hidden className="size-3.5" /> {data.profile ? m.employer_job_review_deidentified_profile() : m.employer_job_review_deidentified()}
        </p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section aria-label={m.employer_job_review_cv_aria()} className="min-w-0 overflow-hidden rounded-xl border border-line bg-subtle lg:col-span-8">
          {data.profile ? (
            // CV tải lên: hồ sơ trích xuất thay cho tệp gốc (tệp không che được liên hệ).
            <div className="m-3 rounded-lg bg-surface p-5"><ExtractedProfile profile={data.profile} /></div>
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
          {data.interview && !data.interview.ended && (
            <p className="m-0 mb-3 rounded-lg bg-subtle p-3 text-xs text-fg-muted">{m.interview_public_before()}</p>
          )}
          <ReviewScorecardForm token={token} review={data.review} />
        </Panel>
      </div>
    </Frame>
  )
}
