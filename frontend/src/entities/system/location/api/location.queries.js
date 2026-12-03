import { queryOptions } from '@tanstack/react-query'
import { getGeoWard, getProvinces, getWards } from './location.api'

// Danh mục địa giới gần như không đổi trong một phiên: một khóa và một staleTime cho mọi nơi
// dùng, để tỉnh/phường tải một lần rồi dùng chung giữa bộ lọc, form tin và thông báo việc.
const CATALOG_STALE_TIME = 30 * 60 * 1000

export const locationKeys = {
  all: ['locations'],
  provinces: () => [...locationKeys.all, 'provinces'],
  wards: (provinceId) => [...locationKeys.all, 'wards', provinceId],
  geoWard: (slug) => [...locationKeys.all, 'geo-ward', slug],
}

/** `useQuery({ ...locationQueries.provinces(), enabled })` — nơi dùng chỉ thêm điều kiện chạy. */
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
