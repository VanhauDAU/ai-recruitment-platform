export function jobDetailPath(job) {
  if (!job?.slug) return '/viec-lam'
  return `/viec-lam/${job.slug}`
}

export default jobDetailPath
