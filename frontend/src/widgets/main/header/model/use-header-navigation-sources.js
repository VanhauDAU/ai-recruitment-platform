import { useQuery } from '@tanstack/react-query'
import { blogQueries } from '@/entities/content/blog'
import { cvTemplateKeys, getCvCategories } from '@/entities/cv/cv-template'
import { jobQueries } from '@/entities/job/job'

const STALE_MS = 5 * 60_000

export function settledList(query) {
  if (query.isError) return []
  if (query.data === undefined) return undefined
  const list = query.data?.results ?? query.data
  return Array.isArray(list) ? list : []
}

export function useHeaderNavigationSources(enabled) {
  const options = { enabled, staleTime: STALE_MS }
  const jobCategories = useQuery({ ...jobQueries.categories(), ...options })
  const industries = useQuery({ ...jobQueries.industries(), ...options })
  const cvCategories = useQuery({ queryKey: cvTemplateKeys.categories(), queryFn: () => getCvCategories(), ...options })
  const blogCategories = useQuery({ ...blogQueries.categories(), ...options })
  return {
    jobGroups: settledList(jobCategories),
    industries: settledList(industries),
    cvStyles: settledList(cvCategories),
    cvPositions: settledList(cvCategories),
    blogCategories: settledList(blogCategories),
  }
}
