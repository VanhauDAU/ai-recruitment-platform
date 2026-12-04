import { companyKeys } from '@/entities/company/company'
import { followCompanyKeys } from '../api/follow-company.keys'

const cacheFilters = (publicId) => [
  { queryKey: followCompanyKeys.status(publicId) },
  { queryKey: companyKeys.details },
  { queryKey: followCompanyKeys.followedLists },
]

export function snapshotFollowCaches(queryClient, publicId) {
  return cacheFilters(publicId).flatMap((filters) => queryClient.getQueriesData(filters))
}

export function restoreFollowCaches(queryClient, snapshot) {
  snapshot.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data))
}

export function writeFollowSurfaces(queryClient, publicId, { following, notify_new_jobs }, followerCount) {
  queryClient.setQueriesData({ queryKey: companyKeys.details }, (profile) => (
    profile?.public_id === publicId
      ? { ...profile, stats: { ...profile.stats, follower_count: followerCount(profile.stats?.follower_count) } }
      : profile
  ))
  queryClient.setQueriesData({ queryKey: followCompanyKeys.followedLists }, (page) => {
    if (!page?.results) return page
    const results = following
      ? page.results.map((company) => (company.public_id === publicId ? { ...company, notify_new_jobs } : company))
      : page.results.filter((company) => company.public_id !== publicId)
    return { ...page, results, count: page.count - (page.results.length - results.length) }
  })
}
