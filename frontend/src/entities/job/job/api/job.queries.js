import { queryOptions } from '@tanstack/react-query'
import {
  getIndustries,
  getJobBenefits,
  getJobCategories,
  getJobDetail,
  getJobLanguages,
  getJobStats,
  getSkills,
} from './job.api'
import { jobKeys } from './job.keys'

const CATALOG_STALE_TIME = 5 * 60 * 1000
const STATS_STALE_TIME = 60 * 1000

export const jobQueries = {
  detail: (slug) => queryOptions({ queryKey: jobKeys.detail(slug), queryFn: () => getJobDetail(slug) }),
  categories: () => queryOptions({ queryKey: jobKeys.categories, queryFn: () => getJobCategories(), staleTime: CATALOG_STALE_TIME }),
  benefits: () => queryOptions({ queryKey: jobKeys.benefits, queryFn: getJobBenefits, staleTime: CATALOG_STALE_TIME }),
  languages: () => queryOptions({ queryKey: jobKeys.languages, queryFn: getJobLanguages, staleTime: CATALOG_STALE_TIME }),
  skills: () => queryOptions({ queryKey: jobKeys.skills, queryFn: () => getSkills(), staleTime: CATALOG_STALE_TIME }),
  industries: () => queryOptions({ queryKey: jobKeys.industries, queryFn: getIndustries, staleTime: CATALOG_STALE_TIME }),
  stats: () => queryOptions({ queryKey: jobKeys.stats, queryFn: getJobStats, staleTime: STATS_STALE_TIME }),
}
