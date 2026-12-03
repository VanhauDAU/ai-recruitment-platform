import { ClockIcon, TrendingUpIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatNumber } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { clearHistory, getHistory, removeHistoryEntry } from '../model/search-history'
import { SearchOption, SectionTitle } from './SearchOption'

/** Cột trái khi ô trống: lịch sử tìm kiếm và vị trí đang tuyển nhiều. */
export default function SearchHistorySection({ isOpen, onSelect, popular = [] }) {
  const [history, setHistory] = useState([])

  useEffect(() => {
    if (isOpen) setHistory(getHistory())
  }, [isOpen])

  function removeEntry(event, entry) {
    event.stopPropagation()
    removeHistoryEntry(entry)
    setHistory(getHistory())
  }

  function clearAll(event) {
    event.stopPropagation()
    clearHistory()
    setHistory([])
  }

  return (
    <div className="space-y-3 px-3 pb-3">
      {history.length > 0 && (
        <div>
          <SectionTitle action={<button type="button" onClick={clearAll} className="cursor-pointer text-xs font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)]">{m.candidate_search_clear_all()}</button>}>
            {m.candidate_search_recent()}
          </SectionTitle>
          <div role="listbox" aria-label={m.candidate_search_recent()}>
            {history.map((entry) => (
              <SearchOption key={`${entry.q}-${entry.by}`} id={`history-${entry.by}-${entry.q}`} onClick={() => onSelect(entry.q, entry.by)} className="!py-1.5">
                <ClockIcon className="shrink-0 text-gray-300" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-gray-700">{entry.q}</span>
                  {entry.count > 0 && <span className="block text-xs text-[var(--brand-primary)]">{m.candidate_search_open_jobs({ count: formatNumber(entry.count) })}</span>}
                </span>
                <span role="button" tabIndex={-1} aria-label={m.candidate_search_remove_entry({ query: entry.q })} onClick={(event) => removeEntry(event, entry)} className="shrink-0 cursor-pointer rounded p-0.5 text-gray-300 transition-all hover:text-gray-500 md:opacity-0 md:group-hover:opacity-100 md:group-data-[active=true]:opacity-100">
                  <XIcon className="text-[10px]" />
                </span>
              </SearchOption>
            ))}
          </div>
        </div>
      )}

      {popular.length > 0 && (
        <div>
          <SectionTitle><span className="inline-flex items-center gap-1"><TrendingUpIcon />{m.candidate_search_popular()}</span></SectionTitle>
          <div role="listbox" aria-label={m.candidate_search_popular()} className="flex flex-wrap gap-1.5 px-1">
            {popular.map((item) => (
              <SearchOption key={item.term} id={`popular-${item.term}`} onClick={() => onSelect(item.term, 'title')} className="!w-auto !gap-1 !rounded-full border border-gray-200 !px-3 !py-1 text-xs text-gray-600 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]">
                {item.term}
                <span className="text-gray-400">{formatNumber(item.open_jobs)}</span>
              </SearchOption>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
