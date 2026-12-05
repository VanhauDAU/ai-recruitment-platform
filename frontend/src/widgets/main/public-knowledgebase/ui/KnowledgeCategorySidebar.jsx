import { Link } from 'react-router'
import {
  KNOWLEDGE_AUDIENCES,
  knowledgeArticlePath,
  knowledgeAudienceLabel,
  knowledgeAudiencePath,
  knowledgeCategoryPath,
} from '@/entities/content/knowledgebase'
import { m } from '@/shared/config/i18n'

export default function KnowledgeCategorySidebar({
  activeSlug,
  audience = 'candidate',
  categories,
  currentArticle,
  relatedArticles = [],
}) {
  const categoryArticles = currentArticle
    ? [currentArticle, ...relatedArticles].sort((left, right) => (
      Number(left.order) - Number(right.order)
      || left.title.localeCompare(right.title, 'vi')
      || left.public_id.localeCompare(right.public_id)
    ))
    : []

  const visibleCategories = categories.filter((category) => (category.audience || 'candidate') === audience)

  return (
    <aside className="knowledge-sidebar" aria-label="Chuyên mục trợ giúp">
      <div className="knowledge-sidebar__group">
        <nav className="knowledge-audience" aria-label={m.candidate_knowledge_audience_nav_aria()}>
          {KNOWLEDGE_AUDIENCES.map((item, index) => {
            const active = audience === item.value
            return (
              <Link
                key={item.value}
                to={knowledgeAudiencePath(item.value)}
                className={`knowledge-audience__tab ${active ? 'is-active' : ''} ${index > 0 ? 'knowledge-audience__tab--secondary' : ''}`}
                aria-current={active && !activeSlug ? 'page' : undefined}
              >
                <svg
                  aria-hidden="true"
                  className="knowledge-audience__shape"
                  viewBox="0 0 220 44"
                  preserveAspectRatio="none"
                >
                  <path
                    className="knowledge-audience__fill"
                    d="M0.5 10C0.5 4.75 4.75 0.5 10 0.5H166C183 0.5 192 10 204 25C213 36 219.5 43.5 220 44H0.5Z"
                  />
                  <path
                    className="knowledge-audience__stroke"
                    d="M0.5 44V10C0.5 4.75 4.75 0.5 10 0.5H166C183 0.5 192 10 204 25C213 36 219.5 43.5 220 43.5"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span className="knowledge-audience__label">{knowledgeAudienceLabel(item.value)}</span>
              </Link>
            )
          })}
        </nav>
        <nav className="knowledge-sidebar__card knowledge-sidebar__card--tabbed" aria-label="Chuyên mục trợ giúp">
          <p className="knowledge-sidebar__eyebrow">Chuyên mục</p>
          {visibleCategories.map((category) => (
            <Link
              key={category.public_id}
              to={knowledgeCategoryPath(category.slug)}
              className={`knowledge-sidebar__item ${activeSlug === category.slug ? 'is-active' : ''}`}
              aria-current={activeSlug === category.slug ? 'page' : undefined}
            >
              <span className="knowledge-sidebar__label">{category.name}</span>
            </Link>
          ))}
        </nav>
      </div>

      {currentArticle && (
        <nav className="knowledge-sidebar__card knowledge-sidebar__questions" aria-label="Bài trong chuyên mục">
          <p className="knowledge-sidebar__eyebrow">Tên chuyên mục</p>
          {categoryArticles.map((article) => (
            <Link
              key={article.public_id}
              to={knowledgeArticlePath(article)}
              className={`knowledge-sidebar__question ${article.public_id === currentArticle.public_id ? 'is-current' : ''}`}
              aria-current={article.public_id === currentArticle.public_id ? 'page' : undefined}
            >
              {article.title}
            </Link>
          ))}
        </nav>
      )}
    </aside>
  )
}
