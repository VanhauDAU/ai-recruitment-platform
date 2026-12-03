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

// Danh mục công khai đổi chậm: giữ tươi 5 phút cho mọi nơi dùng (bộ lọc, form tin,
// header, thông báo việc); số liệu thị trường 1 phút. Nơi dùng vẫn có thể ghi đè staleTime.
const CATALOG_STALE_TIME = 5 * 60 * 1000
const STATS_STALE_TIME = 60 * 1000

/** `useQuery({ ...jobQueries.categories(), select })` — một khóa, một cache cho cả ứng dụng. */
export const jobQueries = {
  detail: (slug) => queryOptions({ queryKey: jobKeys.detail(slug), queryFn: () => getJobDetail(slug) }),
  categories: () => queryOptions({ queryKey: jobKeys.categories, queryFn: () => getJobCategories(), staleTime: CATALOG_STALE_TIME }),
  benefits: () => queryOptions({ queryKey: jobKeys.benefits, queryFn: getJobBenefits, staleTime: CATALOG_STALE_TIME }),
  languages: () => queryOptions({ queryKey: jobKeys.languages, queryFn: getJobLanguages, staleTime: CATALOG_STALE_TIME }),
  skills: () => queryOptions({ queryKey: jobKeys.skills, queryFn: () => getSkills(), staleTime: CATALOG_STALE_TIME }),
  industries: () => queryOptions({ queryKey: jobKeys.industries, queryFn: getIndustries, staleTime: CATALOG_STALE_TIME }),
  stats: () => queryOptions({ queryKey: jobKeys.stats, queryFn: getJobStats, staleTime: STATS_STALE_TIME }),
}
