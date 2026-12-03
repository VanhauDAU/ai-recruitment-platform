export const adminKnowledgeKeys = {
  root: ['admin-knowledgebase'],
  categories: ['admin-knowledgebase', 'categories'],
  articles: (params = {}) => ['admin-knowledgebase', 'articles', params],
  summary: (params = {}) => ['admin-knowledgebase', 'summary', params],
  article: (publicId) => ['admin-knowledgebase', 'article', publicId],
  media: (params = {}) => ['admin-knowledgebase', 'media', params],
}
