export const candidateSearchKeys = {
  all: () => ['candidate-search'],
  list: (params) => ['candidate-search', 'list', params],
  detail: (ref, jobPublicId) => ['candidate-search', 'detail', ref, jobPublicId],
}
