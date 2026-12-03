export const companyKeys = {
  all: ['companies'],
  directoryRoot: ['companies', 'directory'],
  featured: (requestKey = 0) => ['companies', 'directory', 'featured', { requestKey }],
  search: (keyword) => ['companies', 'directory', 'search', { keyword }],
  bannerPicker: (keyword) => ['companies', 'banner-picker', keyword],
  details: ['companies', 'detail'],
  detail: (slug) => ['companies', 'detail', slug],
  similar: (publicId) => ['companies', 'similar', publicId],
  jobFacets: (publicId) => ['companies', 'job-facets', publicId],
}
