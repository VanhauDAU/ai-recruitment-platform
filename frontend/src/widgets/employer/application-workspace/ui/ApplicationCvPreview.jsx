import { ScanIcon, ZoomInIcon, ZoomOutIcon } from 'lucide-react'
import { useState } from 'react'
import { applicationKeys, getApplicationCvFile } from '@/entities/application/application'
import { CvDocumentPreview, UploadedCvPreview } from '@/entities/cv/cv'
import { DownloadApplicationCvButton } from '@/features/employer/candidate/download-application-cv'
import { ShareApplicationReviewButton } from '@/features/employer/candidate/share-application-review'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { Alert, Button, EmptyState, IconButton, LoadingState, Segmented, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { documentFromVersion } from '../model/application-workspace'
import useCvZoom, { CV_PAGE_WIDTH } from '../model/use-cv-zoom'
import ApplicationExtractedProfile from './ApplicationExtractedProfile'
import './application-workspace.css'

const SOURCE_LABELS = {
  builder: m.employer_workspace_app_cv_source_builder(),
  uploaded: m.employer_workspace_app_cv_source_uploaded(),
  imported: m.employer_workspace_app_cv_source_imported(),
}

function ZoomControls({ zoom }) {
  return (
    <div className="ml-auto inline-flex items-center gap-0.5" role="group" aria-label={m.employer_workspace_app_zoom()} title={m.employer_workspace_app_zoom_hint()}>
      <IconButton size="sm" label={m.employer_workspace_app_zoom_out()} disabled={!zoom.canZoomOut} onClick={zoom.zoomOut}>
        <ZoomOutIcon aria-hidden />
      </IconButton>
      <output className="min-w-11 text-center text-xs font-semibold text-fg-muted tabular-nums" aria-live="polite">{Math.round(zoom.zoom * 100)}%</output>
      <IconButton size="sm" label={m.employer_workspace_app_zoom_in()} disabled={!zoom.canZoomIn} onClick={zoom.zoomIn}>
        <ZoomInIcon aria-hidden />
      </IconButton>
      <IconButton size="sm" label={m.employer_workspace_app_zoom_fit()} disabled={zoom.isFit} onClick={zoom.reset}>
        <ScanIcon aria-hidden />
      </IconButton>
    </div>
  )
}

/** CV đã nộp (bản dựng hoặc tệp gốc) với thu phóng, tải PDF, mời đánh giá; hoặc hồ sơ trích xuất. */
export default function ApplicationCvPreview({
  candidateName,
  selectedApplication,
  snapshot,
  selectedPublicId,
  loading,
  error,
  onRetry,
}) {
  // 'cv': CV gốc; 'profile': hồ sơ trích xuất từ CV đó (chỉ khi tính năng phân tích AI bật).
  const [view, setView] = useState('cv')
  const profileAvailable = Boolean(selectedApplication?.ai_match_status)
  const showProfile = profileAvailable && view === 'profile'
  // CV tải lên được nộp bằng tệp gốc: hiện đúng tệp đó thay cho bản dựng từ nội dung.
  const sourceFile = Boolean(snapshot?.cv?.has_source_file)
  const previewDocument = sourceFile ? null : documentFromVersion(snapshot?.cv)
  const ready = Boolean(selectedPublicId && !loading && !error)
  const zoomable = ready && !showProfile && Boolean(previewDocument || sourceFile)
  const { containerRef, ...zoom } = useCvZoom(zoomable, selectedPublicId)
  const cvTitle = snapshot?.submitted_cv_title
    || selectedApplication?.submitted_cv_title
    || selectedApplication?.cv_title
    || m.employer_workspace_app_cv_fallback()
  const sourceLabel = sourceFile
    ? SOURCE_LABELS.uploaded
    : SOURCE_LABELS[snapshot?.submitted_cv_source] || snapshot?.submitted_cv_source

  return (
    <div data-testid="application-cv-preview" className="min-w-0">
      <Panel
        flush
        title={cvTitle}
        description={ready && snapshot
          ? [sourceLabel, sourceFile ? m.employer_workspace_app_cv_uploaded_file() : m.employer_workspace_app_cv_snapshot()].filter(Boolean).join(' · ')
          : undefined}
        actions={profileAvailable && (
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
        )}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2" role="toolbar" aria-label={m.employer_workspace_app_cv_actions()}>
          <DownloadApplicationCvButton publicId={selectedPublicId} candidateName={candidateName} sourceFile={sourceFile} />
          <ShareApplicationReviewButton
            publicId={selectedPublicId}
            candidateName={candidateName}
            jobTitle={selectedApplication?.job_title || ''}
            // CV tải lên chia sẻ bằng hồ sơ trích xuất, chỉ có khi ứng viên đồng ý phân tích AI.
            sharesProfile={sourceFile}
            disabledReason={sourceFile && !snapshot?.allow_ai_analysis ? m.employer_workspace_app_share_disabled_uploaded() : ''}
          />
          {zoomable && <ZoomControls zoom={zoom} />}
        </div>
        {showProfile && (
          <div className="aw-cv-viewport bg-surface">
            <ApplicationExtractedProfile key={selectedPublicId} publicId={selectedPublicId} />
          </div>
        )}
        <div ref={containerRef} className="aw-cv-viewport" hidden={showProfile}>
          {loading && <LoadingState fill label={m.ui_loading_cv()} delay={300} fallback={<div className="aw-cv-page aw-cv-page--loading"><SkeletonText lines={14} avatar /></div>} />}
          {!loading && error && (
            <Alert
              tone="danger"
              title={m.employer_workspace_app_cv_load_error()}
              action={<Button size="sm" onClick={onRetry}>{m.employer_workspace_retry()}</Button>}
            >
              {getApiErrorMessage(error, m.employer_workspace_try_again_later())}
            </Alert>
          )}
          {ready && !sourceFile && !previewDocument && <EmptyState compact title={m.employer_workspace_app_no_cv_preview()} />}
          {ready && sourceFile && (
            // Trình xem PDF tự vừa bề rộng khung (`view=FitH`), nên đổi bề rộng là đổi mức thu phóng.
            <div className="aw-cv-stage aw-cv-stage--file">
              <UploadedCvPreview
                source={{ queryKey: applicationKeys.cvFile(selectedPublicId), load: () => getApplicationCvFile(selectedPublicId) }}
                title={cvTitle}
                className="aw-cv-file"
                style={{ width: CV_PAGE_WIDTH * zoom.zoom }}
              />
            </div>
          )}
          {ready && previewDocument && (
            <div className="aw-cv-stage">
              <div className="aw-cv-page" style={{ zoom: zoom.zoom }}>
                <CvDocumentPreview
                  document={previewDocument}
                  rendererKey={snapshot.cv.template_renderer_key}
                  assets={snapshot.cv.assets}
                  editorChrome={false}
                />
              </div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
