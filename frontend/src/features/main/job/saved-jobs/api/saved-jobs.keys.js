export const savedJobsKeys = {
  list: (candidateKey) => ['saved-jobs', candidateKey],
  recommendations: (candidateKey, limit) => [
    'saved-jobs',
    candidateKey,
    'recommendations',
    ...(limit ? [limit] : []),
  ],
}
