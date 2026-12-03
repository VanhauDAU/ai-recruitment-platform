import { CheckIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { companyDetailPath } from '@/entities/company/company'
import { jobDetailPath } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { SEARCH_BY_TABS } from '../model/search-history'
import useDropdownPosition from '../model/use-dropdown-position'
import useOptionNavigation from '../model/use-option-navigation'
import useSearchSuggestions from '../model/use-search-suggestions'
import useSuggestedJobs, { MATCHING_PATH } from '../model/use-suggested-jobs'
import KeywordSuggestions from './KeywordSuggestions'
import SearchHistorySection from './SearchHistorySection'
import SuggestedJobsSection from './SuggestedJobsSection'

export default function SearchDropdown({ open, onClose, onSelect, keyword = '', searchBy = 'title', onSearchByChange, wrapperRef }) {
  const navigate = useNavigate()
  const dropdownRef = useRef(null)
  const position = useDropdownPosition({ anchorRef: wrapperRef, isOpen: open })
  const suggestions = useSearchSuggestions({ isOpen: open, keyword, searchBy })
  const suggested = useSuggestedJobs({ isOpen: open, keyword, searchBy })
  useOptionNavigation({ anchorRef: wrapperRef, listRef: dropdownRef, isOpen: open, onClose, resetKey: `${keyword}|${searchBy}` })

  useEffect(() => {
    if (!open) return undefined
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && wrapperRef?.current && !wrapperRef.current.contains(event.target)) onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose, open, wrapperRef])

  if (!open || !position) return null

  function go(path) {
    onClose()
    navigate(path)
  }

  function seeAll() {
    if (suggested.source === 'ai') go(MATCHING_PATH)
    else onSelect(suggested.query.q, suggested.query.by)
  }

  return createPortal(
    <div
      ref={dropdownRef}
      className="fixed z-[100] overflow-hidden rounded-2xl border border-gray-100 bg-white text-left shadow-2xl shadow-black/10"
      style={{ left: position.left, top: position.bottom + 8, width: position.width, animation: 'dropdownFadeIn 0.18s ease both' }}
    >
      <style>{`@keyframes dropdownFadeIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div data-testid="search-dropdown" className="flex max-h-[min(32rem,calc(100dvh-1.5rem))] flex-col overflow-y-auto md:flex-row md:divide-x md:divide-gray-100">
        <div className="min-w-0 w-full md:w-[420px] md:shrink-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-4 pb-2 pt-4">
            <span className="shrink-0 text-sm text-gray-500">{m.candidate_search_by_label()}</span>
            {SEARCH_BY_TABS.map((tab) => {
              const active = searchBy === tab.key
              return <button key={tab.key} type="button" aria-pressed={active} onClick={() => onSearchByChange?.(tab.key)} className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${active ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]' : 'border-gray-200 text-gray-600 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]'}`}>{active && <CheckIcon className="text-[10px]" />}{tab.label}</button>
            })}
          </div>
          {suggestions.query ? (
            <KeywordSuggestions
              data={suggestions.data}
              loading={suggestions.loading}
              query={suggestions.query}
              searchBy={searchBy}
              onSelect={onSelect}
              onOpenCompany={(company) => go(companyDetailPath(company.slug))}
              onOpenCategory={(category) => go(`/viec-lam?cat=${category.id}`)}
            />
          ) : (
            <SearchHistorySection isOpen={open} onSelect={onSelect} popular={suggestions.data.popular} />
          )}
        </div>
        <SuggestedJobsSection suggested={suggested} onSelectJob={(job) => go(jobDetailPath(job))} onSeeAll={seeAll} />
      </div>
    </div>,
    document.body,
  )
}
