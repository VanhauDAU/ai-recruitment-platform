import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { getLocationsByIds, locationKeys, locationQueries } from '@/entities/system/location'
import { shortLocationName } from '../lib/job-list-params'

function groupSelectedLocations(selectedLocations, details, provinces) {
  const locationMap = new Map(details.map((location) => [location.id, location]))
  const groups = new Map()
  const provincesById = new Map(provinces.map((province) => [province.id, province]))

  for (const locationId of selectedLocations) {
    const location = locationMap.get(locationId)
    if (!location) continue
    if (location.level === 'province') {
      const group = groups.get(location.id) || { province: location, wards: [], allProvince: false }
      groups.set(location.id, { ...group, province: location, allProvince: true })
      continue
    }
    if (location.level === 'ward') {
      const province = provincesById.get(location.parent)
      const groupKey = province?.id || `ward-${location.id}`
      const group = groups.get(groupKey) || { province, wards: [], allProvince: false }
      if (!group.allProvince && !group.wards.some((ward) => ward.id === location.id)) {
        group.wards.push(location)
      }
      groups.set(groupKey, group)
    }
  }
  return [...groups.values()]
}

const EMPTY = []

// Gộp phường/xã của các tỉnh gợi ý: đủ dữ liệu mới trả mảng (tham chiếu ổn định giữa các
// lần render), còn đang tải trả `null`, một tỉnh lỗi thì bỏ cả gợi ý như trước.
function combineWardGroups(results) {
  if (results.some((result) => result.isError)) return EMPTY
  if (results.some((result) => !result.data)) return null
  return results.map((result) => result.data)
}

function pickSuggestedWards(provinces, wardGroups, selectedLocations) {
  const selected = new Set(selectedLocations)
  const candidates = provinces.flatMap((province, index) => (
    wardGroups[index]
      .filter((ward) => !selected.has(ward.id))
      .map((ward) => ({
        ...ward,
        provinceId: province.id,
        provinceName: shortLocationName(province.name),
      }))
  ))
  return candidates.sort(() => Math.random() - 0.5).slice(0, 12)
}

export default function useJobLocationData(selectedLocations, selectedLocationKey, provinces) {
  // Giữ chi tiết cũ khi đổi lựa chọn để nhóm địa điểm không nháy rỗng trong lúc tải.
  const detailsQuery = useQuery({
    queryKey: locationKeys.byIds(selectedLocations),
    queryFn: () => getLocationsByIds(selectedLocations),
    enabled: selectedLocations.length > 0,
    placeholderData: keepPreviousData,
  })
  const details = selectedLocations.length && !detailsQuery.isError ? detailsQuery.data ?? EMPTY : EMPTY

  const groups = useMemo(
    () => groupSelectedLocations(selectedLocations, details, provinces),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [details, provinces, selectedLocationKey],
  )
  const suggestedProvinces = useMemo(
    () => groups
      .map((group) => group.province)
      .filter(Boolean)
      .filter((province, index, items) => (
        items.findIndex((item) => item.id === province.id) === index
      )),
    [groups],
  )
  const wardGroups = useQueries({
    queries: suggestedProvinces.map((province) => locationQueries.wards(province.id)),
    combine: combineWardGroups,
  })
  const suggestedWards = useMemo(
    () => (wardGroups?.length ? pickSuggestedWards(suggestedProvinces, wardGroups, selectedLocations) : EMPTY),
    // Xáo một lần cho mỗi bộ chọn/dữ liệu phường, không xáo lại ở mỗi lần render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedLocationKey, wardGroups],
  )

  return { selectedLocationGroups: groups, suggestedWards }
}
