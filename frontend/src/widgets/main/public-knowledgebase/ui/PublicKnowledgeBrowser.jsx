import { SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  knowledgeAudiencePath,
  knowledgeCategoryPath,
} from '@/entities/content/knowledgebase'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import usePublicKnowledgebase from '../model/use-public-knowledgebase'
import KnowledgeCategorySidebar from './KnowledgeCategorySidebar'
import KnowledgeQuestionList from './KnowledgeQuestionList'
import { KnowledgeError, KnowledgeLoading, KnowledgeNotFound } from './KnowledgeStates'
import './public-knowledgebase.css'
import { EmptyState, Pagination } from '@/shared/ui/core'

function groupArticles(articles, categories) {
  const groups = new Map()
  articles.forEach((article) => {
    const key = article.category.slug
    const category = categories.find((item) => item.slug === key) || article.category
    if (!groups.has(key)) groups.set(key, { category, articles: [] })
    groups.get(key).articles.push(article)
  })
  return Array.from(groups.values())
}

export default function PublicKnowledgeBrowser({ categorySlug }) {
  const [filter, setFilter] = useState('')
  const [searchPage, setSearchPage] = useState(1)
  const debouncedFilter = useDebouncedValue(filter, 250)
  const { settings } = useSiteSettings()
  const state = usePublicKnowledgebase(categorySlug, debouncedFilter, searchPage)
  const waitingForSearch = filter.trim() !== debouncedFilter.trim()
  const searchActive = Boolean(state.searchQuery)
  const groups = useMemo(
    () => groupArticles(state.data.results || [], state.categories),
    [state.categories, state.data.results],
  )
  const forEmployer = state.audience === 'employer'
  const canonicalPath = state.activeCategory
    ? knowledgeCategoryPath(state.activeCategory.slug)
    : knowledgeAudiencePath(state.audience)
  const heading = state.activeCategory?.name
    || (forEmployer ? m.candidate_knowledge_employer_heading() : 'Câu hỏi thường gặp')
  const title = state.notFound
    ? 'Chuyên mục trợ giúp không tồn tại'
    : `${heading} - Trung tâm trợ giúp`
  const description = state.activeCategory?.description
    || (forEmployer
      ? m.candidate_knowledge_employer_description()
      : 'Giải đáp những câu hỏi thường gặp khi sử dụng ProCV.')
  const allowIndex = !state.notFound
    && !state.hasIndexingParameters
    && settings.knowledgebase_public_enabled === true
    && settings.knowledgebase_search_index_enabled === true
    && settings.seo_robots_index !== false

  useDocumentMetadata({
    title,
    description,
    canonicalPath,
    robots: allowIndex ? 'index, follow' : 'noindex, nofollow',
  })

  if (state.notFound) return <KnowledgeNotFound title="Chuyên mục trợ giúp không tồn tại" />

  return (
    <div className="knowledge-center">
      <div className="knowledge-shell knowledge-shell--browser">
        <KnowledgeCategorySidebar
          activeSlug={searchActive ? undefined : categorySlug}
          audience={state.audience}
          categories={state.categories}
        />

        <main className="knowledge-main" aria-busy={state.refreshing || waitingForSearch}>
          <header className="knowledge-page-header">
            <h1>{heading}</h1>
            <p>{description}</p>
          </header>

          <label className="knowledge-question-filter">
            <SearchIcon aria-hidden="true" />
            <input
              type="search"
              value={filter}
              aria-label="Tìm kiếm trong tất cả chuyên mục"
              placeholder="Tìm kiếm tất cả câu hỏi…"
              onChange={(event) => {
                setFilter(event.target.value)
                setSearchPage(1)
              }}
            />
          </label>

          {searchActive && !state.searching && !waitingForSearch && !state.error && (
            <p className="knowledge-search-summary" role="status" aria-live="polite">
              Tìm thấy <strong>{state.data.count}</strong> kết quả cho “<strong>{state.searchQuery}</strong>”
            </p>
          )}
          {filter.trim().length === 1 && !waitingForSearch && (
            <p className="knowledge-search-hint">Nhập ít nhất 2 ký tự để tìm trong tất cả chuyên mục.</p>
          )}

          {state.loading || state.searching || waitingForSearch ? (
            <KnowledgeLoading />
          ) : state.error ? (
            <KnowledgeError onRetry={state.retry} />
          ) : state.data.results.length === 0 ? (
            <div className="knowledge-empty">
              <EmptyState illustration="default" description={searchActive ? 'Không tìm thấy câu hỏi phù hợp.' : 'Chuyên mục chưa có câu hỏi công khai.'} />
            </div>
          ) : searchActive ? (
            <div className="knowledge-groups">
              <section className="knowledge-group" aria-label="Kết quả tìm kiếm FAQ">
                <KnowledgeQuestionList
                  articles={state.data.results}
                  query={state.searchQuery}
                  showCategory
                />
              </section>
            </div>
          ) : (
            <div className={`knowledge-groups ${state.refreshing ? 'is-refreshing' : ''}`}>
              {groups.map((group) => (
                <section
                  key={group.category.slug}
                  className="knowledge-group"
                  aria-labelledby={`knowledge-${group.category.slug}`}
                >
                  {!categorySlug && (
                    <div className="knowledge-group__heading">
                      <h2 id={`knowledge-${group.category.slug}`}>
                        {group.category.name}
                      </h2>
                    </div>
                  )}
                  {categorySlug && (
                    <h2 id={`knowledge-${group.category.slug}`} className="sr-only">
                      {group.category.name}
                    </h2>
                  )}
                  <KnowledgeQuestionList articles={group.articles} />
                </section>
              ))}
            </div>
          )}

          {state.data.count > state.pageSize && (
            <Pagination showRange={false}
              className="knowledge-pagination"
              page={state.page}
              pageSize={state.pageSize}
              total={state.data.count}
              onChange={searchActive ? setSearchPage : state.setPage}
              aria-label="Phân trang câu hỏi thường gặp"
            />
          )}
        </main>
      </div>
    </div>
  )
}
