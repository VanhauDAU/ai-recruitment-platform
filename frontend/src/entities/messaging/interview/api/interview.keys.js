export const interviewKeys = {
  all: ['interviews'],
  list: (params = {}) => ['interviews', 'list', params],
  ofApplication: (applicationId) => ['interviews', 'list', { application: applicationId }],
  summary: (params = {}) => ['interviews', 'summary', params],
  conflicts: (params = {}) => ['interviews', 'conflicts', params],
  reviews: (interviewId) => ['interviews', 'reviews', interviewId],
  candidate: (when) => ['interviews', 'candidate', when],
}
