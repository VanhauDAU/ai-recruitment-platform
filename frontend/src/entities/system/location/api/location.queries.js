import { queryOptions } from '@tanstack/react-query'
import { getGeoWard, getProvinces, getWards } from './location.api'
import { locationKeys } from './location.keys'

const CATALOG_STALE_TIME = 30 * 60 * 1000

export const locationQueries = {
  provinces: () => queryOptions({ queryKey: locationKeys.provinces(), queryFn: getProvinces, staleTime: CATALOG_STALE_TIME }),
  wards: (provinceId) => queryOptions({
    queryKey: locationKeys.wards(provinceId),
    queryFn: () => getWards(provinceId),
    enabled: Boolean(provinceId),
    staleTime: CATALOG_STALE_TIME,
  }),
  geoWard: (slug) => queryOptions({ queryKey: locationKeys.geoWard(slug), queryFn: () => getGeoWard(slug), enabled: Boolean(slug), staleTime: Infinity }),
}
