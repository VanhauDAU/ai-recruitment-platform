import { useQuery } from '@tanstack/react-query'
import { jobQueries } from '@/entities/job/job'
import { locationQueries } from '@/entities/system/location'

// Dữ liệu tĩnh của sidebar (danh mục, tỉnh thành, ngành) đổi rất chậm —
// giữ tươi 5 phút để không refetch khi điều hướng qua lại.
const SIDEBAR_STALE_MS = 5 * 60_000

export default function useJobSidebarData() {
  const categoriesQuery = useQuery({
    ...jobQueries.categories(),
    staleTime: SIDEBAR_STALE_MS,
  })
  const statsQuery = useQuery({
    ...jobQueries.stats(),
    staleTime: SIDEBAR_STALE_MS,
    select: (stats) => Object.fromEntries((stats.demand || []).map((item) => [item.id, item.count])),
  })
  const provincesQuery = useQuery({
    ...locationQueries.provinces(),
  })
  const industriesQuery = useQuery({
    ...jobQueries.industries(),
    staleTime: SIDEBAR_STALE_MS,
  })

  const settled = [categoriesQuery, statsQuery, provincesQuery, industriesQuery]
    .every((query) => !query.isLoading)

  return {
    categories: categoriesQuery.data ?? [],
    demandCounts: statsQuery.data ?? {},
    provinces: provincesQuery.data ?? [],
    industries: industriesQuery.data ?? [],
    sidebarLoading: !settled,
  }
}
