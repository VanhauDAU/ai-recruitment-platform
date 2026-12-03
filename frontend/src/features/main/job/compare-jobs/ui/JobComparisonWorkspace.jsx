import { CopyIcon, PlusIcon } from 'lucide-react'
import { useQueries } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { jobQueries } from '@/entities/job/job'
import { toast } from '@/shared/lib/toast'
import { COMPARISON_GROUPS, comparisonRowIsDifferent } from '../lib/comparison-presentation'
import { comparisonSearchParams, parseComparisonSlugs } from '../model/comparison-url'
import useJobComparison from '../model/use-job-comparison'
import { CompactMatrix, DesktopMatrix } from './ComparisonMatrix'
import { Switch } from '@/shared/ui/core'

function isNotFound(error) {
  return error?.response?.status === 404
}

export default function JobComparisonWorkspace() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { clearJobs, removeJob, replaceJobs } = useJobComparison()
  const rawQuery = searchParams.toString()
  const slugs = useMemo(
    () => parseComparisonSlugs(new URLSearchParams(rawQuery)),
    [rawQuery],
  )
  const queries = useQueries({
    queries: slugs.map((slug) => ({
      ...jobQueries.detail(slug),
      retry: (failureCount, error) => !isNotFound(error) && failureCount < 1,
    })),
  })
  const [onlyDifferences, setOnlyDifferences] = useState(false)
  const hydratedKeyRef = useRef('')
  const canonicalQuery = comparisonSearchParams(slugs).toString()
  const states = useMemo(
    () => slugs.map((slug, index) => ({
      slug,
      query: queries[index],
      job: queries[index]?.data || null,
      unavailable: isNotFound(queries[index]?.error),
    })),
    [queries, slugs],
  )
  const jobs = useMemo(() => states.map((state) => state.job).filter(Boolean), [states])
  const settled = states.every((state) => !state.query?.isPending)
  const hydratedKey = settled ? states.map((state) => state.job?.public_id || `!${state.slug}`).join('|') : ''

  useEffect(() => {
    if (rawQuery === canonicalQuery) return
    setSearchParams(comparisonSearchParams(slugs), { replace: true })
  }, [canonicalQuery, rawQuery, setSearchParams, slugs])

  useEffect(() => {
    if (!settled || !hydratedKey || hydratedKeyRef.current === hydratedKey) return
    hydratedKeyRef.current = hydratedKey
    replaceJobs(jobs)
  }, [hydratedKey, jobs, replaceJobs, settled])

  const groups = useMemo(() => COMPARISON_GROUPS
    .map((group) => ({
      ...group,
      rows: onlyDifferences ? group.rows.filter((row) => comparisonRowIsDifferent(row, jobs)) : group.rows,
    }))
    .filter((group) => group.rows.length), [jobs, onlyDifferences])

  function updateSlugs(nextSlugs) {
    setSearchParams(comparisonSearchParams(nextSlugs), { replace: true })
  }

  function handleRemove(slug) {
    removeJob(slug)
    updateSlugs(slugs.filter((current) => current !== slug))
  }

  function handleClear() {
    clearJobs()
    updateSlugs([])
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('Đã sao chép liên kết so sánh.')
    } catch {
      toast.info('Bạn có thể sao chép liên kết trên thanh địa chỉ.')
    }
  }

  if (!slugs.length) {
    return (
      <main className="min-h-[60vh] bg-slate-50 px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-xl text-[var(--brand-primary)]"><PlusIcon /></div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Chưa có việc làm để so sánh</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Chọn từ hai đến ba việc làm để xem rõ điểm giống và khác nhau.</p>
          <Link to="/viec-lam" className="mt-6 inline-flex h-11 items-center justify-center rounded-lg !bg-[var(--brand-primary)] px-5 text-sm font-bold !text-white">Khám phá việc làm</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-slate-50 px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <nav className="text-sm text-slate-500"><Link to="/viec-lam" className="font-medium !text-slate-600 hover:!text-[var(--brand-primary)]">Việc làm</Link><span className="px-2 text-slate-300">›</span><span>So sánh việc làm</span></nav>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">So sánh việc làm</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Đối chiếu thông tin quan trọng để lựa chọn cơ hội phù hợp với ưu tiên của bạn.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleCopyLink} className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-800"><CopyIcon /> Sao chép liên kết</button>
            <Link to="/viec-lam" className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 !bg-white px-4 text-sm font-semibold !text-slate-600 hover:!border-[var(--brand-primary)]/40 hover:!text-[var(--brand-primary)]"><PlusIcon /> Thêm việc khác</Link>
          </div>
        </div>

        {slugs.length < 2 && (
          <div role="status" className="mt-5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Chọn thêm ít nhất một việc làm để bắt đầu đối chiếu.</div>
        )}

        <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm font-semibold text-slate-700">Đang so sánh {slugs.length}/3 việc làm</p>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600"><Switch size="sm" checked={onlyDifferences} onChange={setOnlyDifferences} disabled={jobs.length < 2} /> Chỉ hiện điểm khác nhau</label>
            <button type="button" onClick={handleClear} className="text-sm font-semibold text-slate-500 hover:text-slate-800">Xóa tất cả</button>
          </div>
        </div>

        {onlyDifferences && groups.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 shadow-sm">Các tiêu chí hiện có đang giống nhau.</div>
        ) : (
          <>
            <DesktopMatrix groups={groups} states={states} jobs={jobs} onRemove={handleRemove} />
            <CompactMatrix groups={groups} states={states} jobs={jobs} onRemove={handleRemove} />
          </>
        )}
      </div>
    </main>
  )
}
