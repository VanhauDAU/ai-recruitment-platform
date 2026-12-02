import { useQuery } from '@tanstack/react-query'
import { MonitorIcon, SmartphoneIcon } from 'lucide-react'
import { Suspense, useMemo, useState } from 'react'
import { CompanyLayoutPreview } from '@/entities/company/company'
import { getJobBenefits, jobKeys } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { usePreviewFitZoom } from '@/shared/hooks/use-preview-fit-zoom'
import { cx } from '@/shared/lib/cx'
import { Segmented, Skeleton, Switch } from '@/shared/ui/core'

// Bề rộng ảo của khung xem trước; khung được thu nhỏ cho vừa chỗ trống.
const FRAME_WIDTH = { desktop: 1120, mobile: 390 }
const DEVICE_OPTIONS = [
  { value: 'desktop', label: m.employer_company_preview_desktop(), icon: <MonitorIcon aria-hidden /> },
  { value: 'mobile', label: m.employer_company_preview_mobile(), icon: <SmartphoneIcon aria-hidden /> },
]
const PLACEHOLDER = 'm-0 text-sm text-fg-muted'
const NO_BENEFITS = []

/**
 * Bản xem trước trực tiếp theo bố cục nháp. Bộ hiển thị dùng breakpoint theo viewport
 * nên chỉ khung cạnh điều khiển (`wide`, màn rộng) đổi được bề rộng máy tính/di động;
 * trong Sheet của màn hẹp khung luôn ở bố cục di động. Khi có yêu cầu đang chờ duyệt,
 * `showPending` phủ nội dung chờ duyệt lên bản xem trước.
 */
export default function CompanyPagePreview({ content, layout, registry, pinnedJobs, contentForm, showPending, onShowPendingChange, wide = false }) {
  const pending = contentForm?.pending
  const overlay = Boolean(pending && showPending)
  // Phúc lợi chờ duyệt chỉ có `benefit_id`: cần danh mục để hiện tên.
  const benefitsQuery = useQuery({
    queryKey: jobKeys.benefits,
    queryFn: getJobBenefits,
    enabled: overlay && Object.hasOwn(pending, 'benefits'),
    staleTime: 10 * 60_000,
  })
  const benefits = Array.isArray(benefitsQuery.data) ? benefitsQuery.data : NO_BENEFITS
  const pendingContent = useMemo(() => (overlay ? { contentForm, benefits } : undefined), [overlay, contentForm, benefits])
  const [device, setDevice] = useState('desktop')
  const width = wide ? FRAME_WIDTH[device] : undefined
  const { containerRef, zoom } = usePreviewFitZoom(wide, width)

  return (
    <div className="grid min-w-0 gap-3">
      {(pending || wide) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {pending && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg-muted">
              <Switch checked={overlay} onChange={onShowPendingChange} aria-label={m.employer_company_preview_show_pending()} />
              <span aria-hidden>{m.employer_company_preview_show_pending()}</span>
            </label>
          )}
          {wide && (
            <Segmented size="sm" aria-label={m.employer_company_preview_width()} options={DEVICE_OPTIONS} value={device} onChange={setDevice} />
          )}
        </div>
      )}
      <div className={cx('min-w-0 overflow-auto rounded-xl bg-subtle p-3', wide && 'max-h-[calc(100vh-14rem)]')}>
        <div ref={containerRef} className="min-w-0">
          <div className="mx-auto" style={width && { width, zoom }}>
            <Suspense fallback={<div aria-busy="true" aria-label={m.employer_company_preview_loading()}><Skeleton height={160} radius={12} /></div>}>
              <CompanyLayoutPreview
                content={content}
                layout={layout}
                registry={registry}
                pendingContent={pendingContent}
                narrow={!wide || device === 'mobile'}
                slots={{
                  jobs: (
                    <>
                      {pinnedJobs.length > 0 && (
                        <ul className="m-0 mb-3 grid list-none gap-2 p-0 text-sm font-semibold text-fg" aria-label={m.employer_company_preview_pinned()}>
                          {pinnedJobs.map((job) => (
                            <li key={job.public_id}>
                              <span className="mr-1.5 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">{m.employer_company_preview_featured()}</span> {job.title}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className={PLACEHOLDER}>{m.employer_company_preview_jobs_placeholder()}</p>
                    </>
                  ),
                  similar_companies: <p className={PLACEHOLDER}>{m.employer_company_preview_similar_placeholder()}</p>,
                }}
              />
            </Suspense>
          </div>
        </div>
      </div>
      <p className="m-0 text-xs text-fg-subtle">{m.employer_company_preview_note()}</p>
    </div>
  )
}
