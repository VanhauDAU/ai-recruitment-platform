import { FileText } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { CvChoice } from '@/entities/cv/cv'
import { Alert, Button, Dialog, LoadingState, SkeletonBlock } from '@/shared/ui/core'
import { analysisErrorCopy, isAnalysisActive, requestErrorCopy } from '../model/job-fit'
import { useJobFit } from '../model/use-job-fit'
import JobFitResult from './JobFitResult'
import JobFitScan from './JobFitScan'
import './job-fit.css'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { playSoundEffect, preloadSoundEffect } from '@/shared/lib/sound-player'

function formatTime(value) {
  return value
    ? new Date(value).toLocaleString(getIntlLocale(), { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
    : ''
}

function CvPicker({ cvs, loading, selectedId, onSelect, onAnalyze, busy }) {
  if (loading) return <LoadingState delay={600} fallback={<SkeletonBlock title={false} rows={3} />} />
  if (!cvs.length) {
    return (
      <div className="jf-empty-state">
        <p>Bạn chưa có CV nào để so với tin này.</p>
        <Link to="/mau-cv" className="jf-link">Tạo CV</Link>
      </div>
    )
  }
  return (
    <div className="jf-picker">
      <p className="jf-subheading">Chọn CV để so với tin</p>
      <div className="jf-picker__list">
        {cvs.map((cv) => (
          <CvChoice key={cv.public_id} cv={cv} name="job-fit-cv" selected={cv.public_id === selectedId} onSelect={onSelect} />
        ))}
      </div>
      <Button variant="primary" size="lg" block disabled={!selectedId} loading={busy} onClick={() => onAnalyze(selectedId)}>
        Xem độ phù hợp
      </Button>
    </div>
  )
}

export default function JobFitDialog({ job, onClose, onApply }) {
  const fit = useJobFit(job.slug)
  const [picking, setPicking] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const { analysis } = fit
  const defaultCvId = fit.cvs.find((cv) => cv.is_default)?.public_id || fit.cvs[0]?.public_id
  const showPicker = picking || !analysis
  const succeeded = analysis?.status === 'succeeded'
  // Lần phân tích mới luôn chạy hết các bước quét rồi mới mở kết quả, kể cả khi AI trả về rất nhanh.
  const [scanning, setScanning] = useState(false)
  const showScan = !showPicker && scanning && (fit.requesting || isAnalysisActive(analysis) || succeeded)
  const showResult = !showPicker && succeeded && !showScan

  function finishScan() {
    setScanning(false)
    playSoundEffect('aiResult')
  }

  function analyze(cvPublicId) {
    setPicking(false)
    preloadSoundEffect('aiScan')
    preloadSoundEffect('aiResult')
    setScanning(true)
    fit.analyze(cvPublicId, { onError: () => setScanning(false) })
  }

  return (
    <Dialog
      className={`[--ds-dialog-width:720px] jf-modal${showResult ? ' jf-modal--result' : ''}`}
      open
      centered
      title="Độ phù hợp của CV với tin này"
      description={m.candidate_job_fit_description()}
      onClose={onClose}
    >
      <div className={`jf-dialog${showResult ? ' jf-dialog--result' : ''}`}>
        {showPicker ? (
          <CvPicker
            cvs={fit.cvs}
            loading={fit.cvsLoading}
            selectedId={selectedId || defaultCvId}
            onSelect={setSelectedId}
            onAnalyze={analyze}
            busy={fit.requesting}
          />
        ) : (
          <div className="jf-current">
            <span className="jf-current__icon" aria-hidden="true"><FileText /></span>
            <span className="jf-current__text">
              <span className="jf-current__label">{showScan ? m.candidate_job_fit_cv_scanning() : m.candidate_job_fit_cv_selected()}</span>
              <strong>{analysis.cv.title}</strong>
              {fit.isFromEarlier && showResult && <span className="jf-muted"> (kết quả lần trước, {formatTime(analysis.completed_at)})</span>}
            </span>
            <Button size="sm" onClick={() => setPicking(true)}>{showScan ? m.candidate_job_fit_change_cv() : m.candidate_job_fit_reanalyze()}</Button>
          </div>
        )}

        {fit.requestError && <Alert tone="error" title={requestErrorCopy(fit.requestError)} />}
        {showScan && <JobFitScan status={fit.requesting ? 'queued' : analysis.status} onComplete={finishScan} />}
        {!showPicker && analysis?.status === 'failed' && (
          <Alert tone="warning" title={analysisErrorCopy(analysis.error_code)} />
        )}
        {showResult && (
          <JobFitResult
            result={analysis.result}
            actions={onApply && <Button variant="primary" onClick={() => { onClose(); onApply() }}>Ứng tuyển tin này</Button>}
          />
        )}
      </div>
    </Dialog>
  )
}
