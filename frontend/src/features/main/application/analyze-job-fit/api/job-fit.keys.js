const root = ['job-fit']

export const jobFitKeys = {
  all: root,
  cvs: () => [...root, 'cvs'],
  recent: (jobSlug) => [...root, 'recent', jobSlug],
  analysis: (publicId) => [...root, 'analysis', publicId],
}
