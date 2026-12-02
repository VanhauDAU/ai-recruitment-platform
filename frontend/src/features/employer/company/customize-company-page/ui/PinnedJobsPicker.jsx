import { arrayMove } from '@dnd-kit/sortable'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDownIcon, ArrowUpIcon, PinOffIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { employerCompanyPageKeys, getEmployerPinnableJobs } from '@/entities/company/employer-company-page'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { Button, IconButton, SearchInput, SkeletonText } from '@/shared/ui/core'
import { LIST_CLASS, ROW_CLASS } from './list-classes'

const HINT = 'm-0 text-sm text-fg-muted'

function publishedLabel(job) {
  const date = job.published_at ? new Date(job.published_at) : null
  return date && !Number.isNaN(date.getTime()) ? m.employer_company_pinned_published({ date: date.toLocaleDateString(getIntlLocale()) }) : ''
}

/**
 * Tin ghim lên đầu danh sách việc làm của trang công ty. `jobs` là các tin đang
 * ghim theo đúng thứ tự; `onChange` nhận danh sách mã mới (đổi chỗ, bỏ ghim),
 * `onPick` nhận tin vừa chọn từ kết quả tìm kiếm.
 */
export default function PinnedJobsPicker({ jobs, max, disabled = false, onChange, onPick }) {
  const [searching, setSearching] = useState(false)
  const [keyword, setKeyword] = useState('')
  const q = useDebouncedValue(keyword.trim(), 300)
  const ids = jobs.map((job) => job.public_id)
  const full = jobs.length >= max
  const query = useQuery({
    queryKey: employerCompanyPageKeys.pinnableJobs(q),
    queryFn: ({ signal }) => getEmployerPinnableJobs(q, { signal }),
    enabled: searching && !disabled,
    placeholderData: keepPreviousData,
  })
  const results = query.data || []

  return (
    <div className="grid gap-3">
      <p className={HINT}>{m.employer_company_pinned_hint({ count: jobs.length, max })}</p>
      {jobs.length > 0 && (
        <ol className={LIST_CLASS} aria-label={m.employer_company_pinned_list()}>
          {jobs.map((job, index) => (
            <li key={job.public_id} className={ROW_CLASS}>
              <span className="min-w-0 flex-1 text-sm font-medium break-words text-fg">{job.title}</span>
              <IconButton size="sm" label={m.employer_company_section_move_up({ title: job.title })} disabled={disabled || index === 0} onClick={() => onChange(arrayMove(ids, index, index - 1))}>
                <ArrowUpIcon aria-hidden />
              </IconButton>
              <IconButton size="sm" label={m.employer_company_section_move_down({ title: job.title })} disabled={disabled || index === jobs.length - 1} onClick={() => onChange(arrayMove(ids, index, index + 1))}>
                <ArrowDownIcon aria-hidden />
              </IconButton>
              <IconButton size="sm" danger label={m.employer_company_pinned_unpin({ title: job.title })} disabled={disabled} onClick={() => onChange(ids.filter((id) => id !== job.public_id))}>
                <PinOffIcon aria-hidden />
              </IconButton>
            </li>
          ))}
        </ol>
      )}
      {full && <p className={HINT}>{m.employer_company_pinned_full({ max })}</p>}

      {searching && !disabled ? (
        <div className="grid gap-2.5 rounded-xl bg-subtle p-3">
          <SearchInput
            autoFocus
            placeholder={m.employer_company_pinned_search_placeholder()}
            aria-label={m.employer_company_pinned_search_label()}
            maxLength={120}
            value={keyword}
            onChange={setKeyword}
          />
          {query.isPending && <SkeletonText lines={2} />}
          {query.isError && (
            <p className={`${HINT} flex flex-wrap items-center gap-2`} role="alert">
              {m.employer_company_pinned_load_error()}
              <Button variant="link" size="sm" onClick={() => query.refetch()}>{m.employer_company_retry()}</Button>
            </p>
          )}
          {query.isSuccess && results.length === 0 && <p className={HINT}>{m.employer_company_pinned_empty()}</p>}
          {results.length > 0 && (
            <ul className={LIST_CLASS} aria-label={m.employer_company_pinned_results()}>
              {results.map((job) => {
                const pinned = ids.includes(job.public_id)
                return (
                  <li key={job.public_id} className={ROW_CLASS}>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-sm font-medium break-words text-fg">{job.title}</p>
                      <p className="m-0 text-xs text-fg-muted">{publishedLabel(job)}</p>
                    </div>
                    <Button size="sm" disabled={pinned || full} aria-label={m.employer_company_pinned_pin_label({ title: job.title })} onClick={() => onPick(job)}>
                      {pinned ? m.employer_company_pinned_done() : m.employer_company_pinned_pin()}
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
          <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setSearching(false)}>{m.employer_company_pinned_close_search()}</Button>
        </div>
      ) : (
        <Button icon={<PlusIcon aria-hidden />} className="justify-self-start" disabled={disabled || full} onClick={() => setSearching(true)}>{m.employer_company_pinned_add()}</Button>
      )}
    </div>
  )
}
