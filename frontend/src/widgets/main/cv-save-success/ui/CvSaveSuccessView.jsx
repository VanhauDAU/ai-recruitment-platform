import { ArrowRightIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, CircleCheckIcon, MapPinIcon, PencilIcon, RotateCwIcon, ShieldCheckIcon, StarIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toBlob } from 'html-to-image'
import { Link } from 'react-router'
import { CvDocumentPreview, getCv, getCvVersion } from '@/entities/cv/cv'
import { formatLocations, formatSalary, getCvJobRecommendations, jobDetailPath } from '@/entities/job/job'
import { CvDownloadButton } from '@/features/main/cv/export-cv-pdf'
import { RecruiterVisibilityControl } from '@/features/main/cv/update-recruiter-visibility'
import { JobImpressionBoundary } from '@/features/main/job/track-job-engagement'
import { m } from '@/shared/config/i18n'
import { Alert, Button, LoadingState, SkeletonBlock, SkeletonImage } from '@/shared/ui/core'

function displayCvTitle(title) {
  const normalized = (title || '').trim()
  if (!normalized) return 'CV của bạn'
  return /^cv\b/i.test(normalized) ? normalized : `CV của ${normalized}`
}

function versionDocument(version) {
  return {
    schema_version: version.schema_version,
    content_json: version.content_json,
    layout_json: version.layout_json,
    style_json: version.style_json,
  }
}

function SavedVersionImage({ version, title, onError }) {
  const sourceRef = useRef(null)
  const onErrorRef = useRef(onError)
  // Ảnh của mọi trang (trước đây chỉ chụp trang 1 nên CV 2 trang trông như 1 trang).
  const [imageUrls, setImageUrls] = useState([])
  const [pageIndex, setPageIndex] = useState(0)
  onErrorRef.current = onError

  useEffect(() => {
    let active = true
    const objectUrls = []
    const pendingFrames = new Set()
    const scheduleFrame = (callback) => {
      const requestFrame = globalThis.requestAnimationFrame || globalThis.setTimeout
      const frameId = requestFrame(callback)
      pendingFrames.add(frameId)
      return frameId
    }
    const cancelPendingFrames = () => {
      const cancelFrame = globalThis.cancelAnimationFrame || globalThis.clearTimeout
      pendingFrames.forEach((frameId) => cancelFrame(frameId))
      pendingFrames.clear()
    }
    const waitForNextPaint = () => new Promise((resolve) => {
      scheduleFrame(() => {
        if (!active) return
        scheduleFrame(() => {
          if (active) resolve()
        })
      })
    })
    const capture = async () => {
      try {
        await globalThis.document.fonts?.ready
        if (!active) return
        await waitForNextPaint()
        if (!active) return
        // Bộ chia trang đo lại sau khi font về: đợi thêm một nhịp để số trang ổn định.
        await waitForNextPaint()
        if (!active) return
        const pages = [...(sourceRef.current?.querySelectorAll('.cv-document-preview__page') || [])]
        if (!pages.length) throw new Error('CV preview page is unavailable.')
        const images = pages.flatMap((page) => [...page.querySelectorAll('img')])
        await Promise.allSettled(images.map((image) => image.complete ? image.decode?.() : new Promise((resolve) => {
          image.addEventListener('load', resolve, { once: true })
          image.addEventListener('error', resolve, { once: true })
        })))
        if (!active) return
        for (const page of pages) {
          const blob = await toBlob(page, {
            backgroundColor: '#ffffff',
            cacheBust: false,
            pixelRatio: 1,
            width: page.scrollWidth,
            height: page.scrollHeight,
          })
          if (!active) return
          if (!blob) throw new Error('CV preview image is empty.')
          objectUrls.push(globalThis.URL.createObjectURL(blob))
        }
        if (active) setImageUrls([...objectUrls])
      } catch {
        if (active) onErrorRef.current()
      }
    }
    capture()
    return () => {
      active = false
      cancelPendingFrames()
      objectUrls.forEach((url) => globalThis.URL.revokeObjectURL(url))
    }
  }, [version])

  return (
    <>
      {imageUrls.length ? (
        <div className="relative h-full w-full">
          <img src={imageUrls[Math.min(pageIndex, imageUrls.length - 1)]} alt={imageUrls.length > 1 ? m.candidate_cv_saved_page_alt({ title, page: Math.min(pageIndex, imageUrls.length - 1) + 1 }) : `Ảnh xem trước ${title}`} className="h-full w-full object-contain object-top" />
          {imageUrls.length > 1 && (
            <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-2">
              <button type="button" aria-label={m.candidate_cv_saved_page_previous()} disabled={pageIndex === 0} onClick={() => setPageIndex((index) => Math.max(0, index - 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-slate-700 shadow ring-1 ring-slate-200 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeftIcon /></button>
              <span className="rounded-full bg-slate-900/75 px-3 py-1 text-xs font-semibold text-white">{m.candidate_cv_saved_page_counter({ page: Math.min(pageIndex, imageUrls.length - 1) + 1, total: imageUrls.length })}</span>
              <button type="button" aria-label={m.candidate_cv_saved_page_next()} disabled={pageIndex >= imageUrls.length - 1} onClick={() => setPageIndex((index) => Math.min(imageUrls.length - 1, index + 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-slate-700 shadow ring-1 ring-slate-200 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRightIcon /></button>
            </div>
          )}
        </div>
      ) : (
        <div className="w-full px-8 text-center">
          <SkeletonImage className="!h-52 !w-full" />
          <p className="mt-4 text-sm font-medium text-slate-400">Đang tạo ảnh từ phiên bản CV vừa lưu…</p>
        </div>
      )}
      <div ref={sourceRef} aria-hidden="true" className="cv-saved-version-capture fixed left-[-10000px] top-0 w-[210mm] bg-white">
        <CvDocumentPreview
          document={versionDocument(version)}
          rendererKey={version.template_renderer_key}
          assets={version.assets}
          editorChrome={false}
          pageLabelVariant="none"
        />
      </div>
    </>
  )
}

function CvPreviewCard({ cv, version, publicId, previewError, onCaptureError, onRetryPreview }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--brand-primary)] bg-white p-3 shadow-[0_12px_28px_color-mix(in_srgb,var(--brand-primary)_8%,transparent)]">
      <div className="flex aspect-[210/280] items-center justify-center overflow-hidden rounded-lg bg-[#f8fafb]">
        {version && !previewError ? (
          <SavedVersionImage version={version} title={cv.title} onError={onCaptureError} />
        ) : previewError ? (
          <div className="max-w-xs px-6 text-center">
            <p className="font-bold text-slate-600">Chưa thể tạo ảnh xem trước</p>
            <p className="mt-2 text-sm leading-5 text-slate-400">Không thể tải phiên bản vừa lưu. CV vẫn được lưu an toàn.</p>
            <Button className="mt-4 !border-[var(--brand-primary)] !font-bold !text-[var(--brand-primary)]" icon={<RotateCwIcon />} onClick={onRetryPreview}>
              Tải lại bản xem trước
            </Button>
          </div>
        ) : (
          <div className="w-full px-8 text-center">
            <SkeletonImage className="!h-52 !w-full" />
            <p className="mt-4 text-sm font-medium text-slate-400">Đang tải phiên bản CV vừa lưu…</p>
          </div>
        )}
      </div>
      <h2 className="mt-5 text-center text-xl font-extrabold text-[#26384a]">{displayCvTitle(cv.title)}</h2>
      <div className="mt-4 flex flex-wrap justify-center gap-3 pb-2">
        <Link to={`/cv/${publicId}/chinh-sua?mode=edit`}>
          <Button shape="round" size="lg" icon={<PencilIcon />} className="!border-[var(--brand-primary)] !font-bold !text-[var(--brand-primary)] hover:!bg-[var(--brand-primary-soft)]">
            Chỉnh sửa
          </Button>
        </Link>
        <CvDownloadButton publicId={publicId} versionPublicId={version?.public_id || cv.latest_version_public_id} title={cv.title} />
      </div>
    </div>
  )
}

function VisibilityCard({ publicId }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-[0_2px_14px_rgba(15,23,42,0.05)] md:p-7">
      <h2 className="text-xl font-extrabold leading-snug text-[#26384a] md:text-2xl">200,000 NTD đang tìm kiếm ứng viên mỗi ngày!</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600 md:text-base">
        Hãy bật Cho phép ngay để không bỏ lỡ những cơ hội nghề nghiệp đầy tiềm năng.
        <Link to="/viec-lam" className="ml-1 font-semibold text-[var(--brand-primary)] underline">Khám phá nhà tuyển dụng uy tín.</Link>
      </p>
      <div className="mt-4"><RecruiterVisibilityControl cvPublicId={publicId} /></div>
      <div className="mt-5 space-y-2 text-sm leading-6 text-slate-500 md:text-base">
        <p>Khi cho phép, nhà tuyển dụng uy tín có thể tiếp cận kinh nghiệm làm việc, học vấn và kỹ năng trên CV của bạn.</p>
        <p className="flex items-start gap-2"><CheckIcon className="mt-1" /><span>Nếu phù hợp, nhà tuyển dụng sẽ gửi cho bạn một <strong>Lời mời kết nối.</strong></span></p>
        <p className="flex items-start gap-2"><ShieldCheckIcon className="mt-1" /><span>Họ tên, ảnh đại diện, số điện thoại, email và địa chỉ chỉ được chia sẻ sau khi bạn đồng ý lời mời.</span></p>
        <p>Bạn có thể thay đổi lại quyền này bất cứ lúc nào trong phần cài đặt tài khoản.</p>
      </div>
    </section>
  )
}

function JobCard({ job }) {
  // Chỉ nhãn và lý do bằng lời, không hiện điểm: con số duy nhất ứng viên thấy là của
  // phân tích "Xem độ phù hợp" trên trang tin, tránh hai con số mâu thuẫn nhau.
  const compatibility = job.is_high_match ? 'Rất phù hợp' : 'Phù hợp'
  return (
    <JobImpressionBoundary slug={job.slug}>
      <Link to={jobDetailPath(job)} className="group relative flex gap-4 overflow-hidden rounded-2xl border border-white !bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:border-[var(--brand-primary)]/40 hover:shadow-[0_10px_28px_color-mix(in_srgb,var(--brand-primary)_12%,transparent)] md:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white md:h-24 md:w-24">
        {job.company_logo_url ? <img src={job.company_logo_url} alt="" className="h-full w-full object-contain p-2" /> : <span className="text-2xl font-black text-[var(--brand-primary)]">{job.company_name?.charAt(0) || 'P'}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-base font-extrabold leading-6 text-[#26384a] transition group-hover:text-[var(--brand-primary)]">{job.title}</h3>
        <p className="mt-1 truncate text-sm uppercase text-slate-500">{job.company_name}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
          <span className="rounded-md bg-[#f1f3f5] px-3 py-1">{formatSalary(job)}</span>
          {formatLocations(job) && <span className="inline-flex items-center gap-1 rounded-md bg-[#f1f3f5] px-3 py-1"><MapPinIcon />{formatLocations(job)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-bold ${job.is_high_match ? 'border-[var(--brand-primary)]/20 bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
            <StarIcon fill="currentColor" /> {compatibility}
          </span>
          {[...new Set(job.match_reasons || [])].map((reason) => (
            <span key={reason} className="rounded-full bg-[var(--brand-primary-soft)] px-3 py-1 font-semibold text-[var(--brand-primary-hover)]">
              {reason}
            </span>
          ))}
        </div>
        <span className="mt-3 inline-flex items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 py-2 text-sm font-bold text-white shadow-sm transition group-hover:bg-[#009643] md:absolute md:bottom-4 md:right-4 md:mt-0 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
          Ứng tuyển
        </span>
        </div>
      </Link>
    </JobImpressionBoundary>
  )
}

export default function CvSaveSuccessView({ publicId, savedCv = null, savedVersion = null }) {
  const [cv, setCv] = useState(savedCv)
  const [version, setVersion] = useState(savedVersion)
  const [recommendations, setRecommendations] = useState(null)
  const [error, setError] = useState(false)
  const [previewError, setPreviewError] = useState(false)
  const [previewRetry, setPreviewRetry] = useState(0)

  useEffect(() => {
    let active = true
    getCv(publicId).then((value) => {
      if (active) setCv(value)
    }).catch(() => {
      if (active && !savedCv) setError(true)
    })
    getCvJobRecommendations(publicId).then((value) => {
      if (active) setRecommendations(value)
    }).catch((recommendationError) => {
      if (!active) return
      setRecommendations({
        results: [],
        related_positions: [],
        focus_keyword: '',
        consent_required: recommendationError.response?.status === 403,
      })
    })
    return () => { active = false }
  }, [publicId, savedCv])

  useEffect(() => {
    if (version || !cv?.latest_version_public_id) return undefined
    let active = true
    setPreviewError(false)
    getCvVersion(publicId, cv.latest_version_public_id).then((value) => {
      if (active) setVersion(value)
    }).catch(() => {
      if (active) setPreviewError(true)
    })
    return () => { active = false }
  }, [cv?.latest_version_public_id, previewRetry, publicId, version])

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><Alert tone="error" title="Không thể tải CV vừa lưu" description="Vui lòng quay lại trang quản lý CV và thử lại." action={<Link to="/tai-khoan/cv-cua-toi">Quản lý CV</Link>} /></div>
  if (!cv) return <div className="mx-auto grid max-w-[1180px] gap-6 px-4 py-8 lg:grid-cols-[410px_1fr]"><SkeletonBlock rows={16} /><SkeletonBlock rows={14} /></div>

  const jobs = recommendations || { results: [], related_positions: [], focus_keyword: '' }
  const viewAllPath = jobs.focus_keyword ? `/viec-lam?search=${encodeURIComponent(jobs.focus_keyword)}` : '/viec-lam'
  return (
    <div className="min-h-screen bg-[#f3f5f7] py-6 md:py-8">
      <div className="mx-auto grid max-w-[1180px] gap-6 px-4 lg:grid-cols-[410px_minmax(0,1fr)] lg:px-0">
        <aside className="h-fit lg:sticky lg:top-24">
          <div className="rounded-2xl bg-gradient-to-b from-[#e7fbf1] via-white to-white p-5 shadow-[0_3px_18px_rgba(15,23,42,0.06)]">
            <div className="flex items-center gap-4 px-1 py-2">
              <CircleCheckIcon fill="currentColor" stroke="#fff" className="text-6xl" />
              <div><h1 className="text-2xl font-extrabold text-[#00a848]">Lưu CV thành công!</h1><p className="mt-1 leading-6 text-slate-600">Hồ sơ của bạn đã được cập nhật. Bạn có thể dùng CV này để ứng tuyển ngay.</p></div>
            </div>
            <div className="mt-5"><CvPreviewCard cv={cv} version={version} publicId={publicId} previewError={previewError} onCaptureError={() => setPreviewError(true)} onRetryPreview={() => {
                setPreviewError(false)
                if (!version) setPreviewRetry((value) => value + 1)
              }} /></div>
            <Link to="/tai-khoan/cv-cua-toi" className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--brand-primary)] bg-white py-3 font-bold text-[var(--brand-primary)] transition hover:bg-[var(--brand-primary-soft)]">Tới trang quản lý CV <ArrowRightIcon /></Link>
          </div>
        </aside>

        <main className="min-w-0 space-y-7">
          <VisibilityCard publicId={publicId} />
          <section>
            <h2 className="mb-4 text-2xl font-extrabold text-[#26384a]">Việc làm {jobs.focus_keyword && <>&ldquo;{jobs.focus_keyword}&rdquo; </>}phù hợp với CV của bạn</h2>
            {!recommendations ? (
              <LoadingState delay={600} fallback={<SkeletonBlock rows={5} />} />
            ) : jobs.consent_required ? (
              <div className="rounded-2xl border border-[var(--brand-primary)]/20 bg-white p-7 text-center shadow-sm">
                <ShieldCheckIcon className="text-3xl" />
                <h3 className="mt-3 text-lg font-bold text-[#26384a]">Bật quyền gợi ý việc làm</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                  Hệ thống chỉ đọc nhu cầu và CV để tìm cơ hội phù hợp sau khi bạn đồng ý.
                </p>
                <Link
                  to="/tai-khoan/cai-dat-goi-y-viec-lam"
                  className="mt-4 inline-flex rounded-full bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#009643]"
                >
                  Đi tới cài đặt gợi ý
                </Link>
              </div>
            ) : jobs.results.length ? (
              <div className="space-y-4">{jobs.results.map((job) => <JobCard key={job.public_id} job={job} />)}</div>
            ) : (
              <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                Chưa có việc làm đủ phù hợp. Hệ thống sẽ tiếp tục cập nhật cho bạn.
              </div>
            )}
            <div className="mt-6 flex justify-center"><Link to={viewAllPath} className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--brand-primary)] bg-white px-7 py-3 font-bold text-[var(--brand-primary)] transition hover:bg-[var(--brand-primary-soft)]">Việc làm phù hợp với CV của bạn <ArrowRightIcon /></Link></div>
          </section>
          {jobs.related_positions.length > 0 && (
            <section className="rounded-2xl bg-white p-6 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
              <h2 className="text-xl font-extrabold text-[#26384a]">Vị trí có thể bạn quan tâm</h2>
              <div className="mt-4 flex flex-wrap gap-3">{jobs.related_positions.map((position) => <Link key={position.label} to={`/viec-lam?search=${encodeURIComponent(position.search)}`} className="rounded-full border border-slate-200 bg-[#f8fafb] px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)]">{position.label}</Link>)}</div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
