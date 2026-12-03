export const publicKnowledgeKeys = {
  root: ['public-knowledgebase'],
  categories: ['public-knowledgebase', 'categories'],
  articles: (params = {}) => ['public-knowledgebase', 'articles', params],
  article: (categorySlug, articleSlug) => [
    'public-knowledgebase',
    'article',
    categorySlug,
    articleSlug,
  ],
}
