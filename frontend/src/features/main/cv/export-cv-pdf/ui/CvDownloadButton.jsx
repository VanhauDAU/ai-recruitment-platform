import { CircleCheckIcon, DownloadIcon, LoaderCircleIcon, RotateCwIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createCvPdfExport, downloadCvPdf, getCvPdfExport, retryCvPdfExport } from '@/entities/cv/cv'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Dialog, Progress } from '@/shared/ui/core'
import { m } from '@/shared/config/i18n'


/** Tạo PDF từ phiên bản đã lưu rồi tải về; `renderTrigger` đổi kiểu nút theo nơi đặt. */
export default function CvDownloadButton({ publicId, versionPublicId, title, renderTrigger }) {
  const [open, setOpen] = useState(false)
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // Mỗi lần bấm "Tải về" là một lượt; trong một lượt mỗi bản PDF chỉ tải một lần
  // (poll chồng nhau có thể trả "completed" hai lần).
  const [attempt, setAttempt] = useState(0)
  const downloadedRef = useRef(null)

  useEffect(() => {
    if (!job || !['pending', 'processing'].includes(job.status)) return undefined
    const timer = window.setInterval(() => {
      getCvPdfExport(publicId, job.public_id)
        .then(setJob)
        .catch(() => setError('Không thể cập nhật trạng thái tạo PDF.'))
    }, 2_000)
    return () => window.clearInterval(timer)
  }, [job, publicId])

  useEffect(() => {
    const downloadKey = `${attempt}:${job?.public_id}`
    if (job?.status !== 'completed' || !job.download_url || downloadedRef.current === downloadKey) return
    downloadedRef.current = downloadKey
    setSubmitting(true)
    downloadCvPdf(job.download_url)
      .then((blob) => {
        triggerBlobDownload(blob, `${title || 'CV'}.pdf`)
        toast.success('CV đã sẵn sàng và đang được tải xuống.')
      })
      .catch(() => setError('Không thể tải PDF. Vui lòng thử lại.'))
      .finally(() => setSubmitting(false))
  }, [attempt, job, title])

  async function startDownload() {
    setOpen(true)
    setSubmitting(true)
    setError('')
    try {
      const created = await createCvPdfExport(publicId, versionPublicId)
      setAttempt((current) => current + 1)
      setJob(created)
    } catch {
      setError('Không thể tạo bản PDF. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  async function retry() {
    if (!job) return startDownload()
    setSubmitting(true)
    setError('')
    try {
      setJob(await retryCvPdfExport(publicId, job.public_id))
    } catch {
      setError('Không thể gửi lại yêu cầu tạo PDF.')
    } finally {
      setSubmitting(false)
    }
  }

  const progress = job?.status === 'completed' ? 100 : job?.status === 'processing' ? 72 : 34
  return (
    <>
      {renderTrigger ? renderTrigger({ onClick: startDownload }) : (
        <Button variant="primary" shape="round" size="lg" icon={<DownloadIcon />} className="!bg-[var(--brand-primary)] hover:!bg-[#009643]" onClick={startDownload}>
          Tải về
        </Button>
      )}
      <Dialog className="[--ds-dialog-width:480px]" open={open} onClose={() => setOpen(false)} centered>
        <div className="px-2 py-4 text-center">
          {job?.status === 'completed' && !error ? (
            <CircleCheckIcon fill="currentColor" stroke="#fff" className="text-5xl" />
          ) : (
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-3xl text-[var(--brand-primary)]"><LoaderCircleIcon aria-hidden className="animate-spin" /></span>
          )}
          <h3 className="mt-4 text-xl font-extrabold text-slate-800">
            {job?.status === 'completed' ? 'CV đã sẵn sàng!' : 'Đang chuẩn bị CV của bạn'}
          </h3>
          <p className="mt-2 text-sm text-slate-500">PDF được tạo từ đúng phiên bản vừa lưu trên máy chủ.</p>
          <Progress className="mt-5" value={progress} label={m.candidate_cv_pdf_progress_label()} />
          {error && <Alert className="mt-4 text-left" tone="error" title={error} />}
          {(error || job?.status === 'failed') && <Button className="mt-4" icon={<RotateCwIcon />} loading={submitting} onClick={retry}>Thử lại</Button>}
          {job?.status === 'completed' && <Button className="mt-4" onClick={() => setOpen(false)}>Đóng</Button>}
        </div>
      </Dialog>
    </>
  )
}
