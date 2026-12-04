function normalizeListParams(params) {
  if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) {
    return params.toString()
  }
  return params ?? {}
}

export const jobKeys = {
  all: ['jobs'],
  publicLists: () => [...jobKeys.all, 'list'],
  list: (params) => [...jobKeys.publicLists(), normalizeListParams(params)],
  homepageBest: (params) => [...jobKeys.all, 'homepage-best', normalizeListParams(params)],
  homepageBestLocations: () => [...jobKeys.all, 'homepage-best-locations'],
  nearby: (params) => [...jobKeys.all, 'nearby', normalizeListParams(params)],
  nearbyMap: (params) => [...jobKeys.all, 'nearby-map', normalizeListParams(params)],
  detail: (slug) => ['jobs', 'detail', slug],
  stats: ['jobs', 'stats'],
  searchSuggest: (q, searchBy) => ['jobs', 'search-suggest', q, searchBy === 'company' ? 'company' : 'title'],
  categories: ['jobs', 'categories'],
  benefits: ['jobs', 'benefits'],
  languages: ['jobs', 'languages'],
  skills: ['skills', 'catalog'],
  skillSearch: (query) => ['skills', 'search', query],
  industries: ['jobs', 'industries'],
  employerLists: ['jobs', 'employer-list'],
  employerList: (params = {}) => ['jobs', 'employer-list', params],
  employerDetail: (publicId) => ['jobs', 'employer-detail', publicId],
  cvRecommendations: (cvPublicId) => ['jobs', 'cv-recommendations', cvPublicId],
  candidateRecommendationsRoot: ['jobs', 'candidate-recommendations'],
  candidateRecommendations: (params = {}) => ['jobs', 'candidate-recommendations', params],
  inlineRecommendationsRoot: ['jobs', 'inline-recommendations'],
  inlineRecommendations: (params = {}) => ['jobs', 'inline-recommendations', params],
  postingContext: ['jobs', 'posting-context'],
  adminModeration: (params = {}) => ['jobs', 'admin-moderation', params],
  suggestions: (term) => ['jobs', 'suggestions', term],
  interested: (params) => ['jobs', 'interested', params],
}
