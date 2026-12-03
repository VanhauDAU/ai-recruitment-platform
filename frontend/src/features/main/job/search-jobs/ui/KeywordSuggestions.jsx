import { Building2Icon, LayoutGridIcon, SearchIcon, SparklesIcon } from 'lucide-react'
import { CompanyLogo } from '@/entities/company/company'
import { formatNumber } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Highlight, SearchOption, SectionTitle } from './SearchOption'

const MAX_KEYWORDS = 6

/** Cột trái khi đang gõ: sửa lỗi gõ, từ khóa, công ty, ngành nghề khớp. */
export default function KeywordSuggestions({ data, query, searchBy, onSelect, onOpenCompany, onOpenCategory, loading }) {
  const { suggestions, companies, categories, did_you_mean: didYouMean } = data
  const empty = !suggestions.length && !companies.length && !categories.length

  return (
    <div className="space-y-3 px-3 pb-3">
      <SearchOption id="query" onClick={() => onSelect(query, searchBy)}>
        <SearchIcon className="shrink-0 text-[var(--brand-primary)]" />
        <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{m.candidate_search_run()} “<span className="font-semibold text-gray-900">{query}</span>”</span>
        <kbd className="hidden shrink-0 rounded border border-gray-200 px-1.5 text-[10px] text-gray-400 sm:inline">Enter</kbd>
      </SearchOption>

      {didYouMean && (
        <SearchOption id="did-you-mean" onClick={() => onSelect(didYouMean, searchBy)} className="bg-amber-50/70">
          <SparklesIcon className="shrink-0 text-amber-500" />
          <span className="min-w-0 flex-1 truncate text-sm text-gray-600">{m.candidate_search_did_you_mean()} <span className="font-semibold text-gray-900">{didYouMean}</span>?</span>
        </SearchOption>
      )}

      {suggestions.length > 0 && (
        <div>
          <SectionTitle>{m.candidate_search_keywords()}</SectionTitle>
          <div role="listbox" aria-label={m.candidate_search_keywords()}>
            {suggestions.slice(0, MAX_KEYWORDS).map((term) => (
              <SearchOption key={term} id={`kw-${term}`} onClick={() => onSelect(term, searchBy)}>
                <SearchIcon className="shrink-0 text-gray-300" />
                <span className="truncate text-sm text-gray-500"><Highlight text={term} query={query} /></span>
              </SearchOption>
            ))}
          </div>
        </div>
      )}

      {companies.length > 0 && (
        <div>
          <SectionTitle>{m.candidate_search_companies()}</SectionTitle>
          <div role="listbox" aria-label={m.candidate_search_companies()}>
            {companies.map((company) => (
              <SearchOption key={company.slug} id={`company-${company.slug}`} onClick={() => onOpenCompany(company)}>
                <CompanyLogo company={{ company_name: company.name, logo_url: company.logo_url }} width={32} height={32} className="h-8 w-8 rounded-md text-xs" imageClassName="p-0.5" />
                <span className="min-w-0 flex-1 truncate text-sm text-gray-600"><Highlight text={company.name} query={query} /></span>
                <span className="shrink-0 text-xs text-[var(--brand-primary)]">{m.candidate_search_open_jobs({ count: formatNumber(company.open_jobs) })}</span>
              </SearchOption>
            ))}
          </div>
        </div>
      )}

      {categories.length > 0 && (
        <div>
          <SectionTitle>{m.candidate_search_categories()}</SectionTitle>
          <div role="listbox" aria-label={m.candidate_search_categories()}>
            {categories.map((category) => (
              <SearchOption key={category.id} id={`category-${category.id}`} onClick={() => onOpenCategory(category)}>
                <LayoutGridIcon className="shrink-0 text-gray-300" />
                <span className="min-w-0 flex-1 truncate text-sm text-gray-600"><Highlight text={category.name} query={query} /></span>
                <span className="shrink-0 text-xs text-[var(--brand-primary)]">{m.candidate_search_open_jobs({ count: formatNumber(category.open_jobs) })}</span>
              </SearchOption>
            ))}
          </div>
        </div>
      )}

      {empty && !didYouMean && !loading && (
        <p className="flex items-center gap-2 px-1 text-xs text-gray-400"><Building2Icon className="shrink-0" />{m.candidate_search_no_suggestion()}</p>
      )}
    </div>
  )
}
