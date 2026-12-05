import { queryOptions } from '@tanstack/react-query'
import { getBanners } from './banner.api'
import { bannerKeys } from './banner.keys'

const PUBLIC_STALE_TIME = 5 * 60 * 1000

export const bannerQueries = {
  public: (placement) => queryOptions({
    queryKey: bannerKeys.public(placement),
    queryFn: () => getBanners(placement),
    staleTime: PUBLIC_STALE_TIME,
  }),
}
