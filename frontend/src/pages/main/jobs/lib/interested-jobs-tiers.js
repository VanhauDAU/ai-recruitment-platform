export const SUGGESTION_LIMIT = 6

function tierParams(categoryIds, locationIds) {
  const params = new URLSearchParams()
  categoryIds.forEach((id) => params.append('category', id))
  locationIds.forEach((id) => params.append('location', id))
  params.set('page_size', String(SUGGESTION_LIMIT))
  return params
}

export function buildInterestedJobTiers({ preference, selectedCategories = [], selectedLocations = [] }) {
  const categoryIds = preference?.desired_specializations?.length
    ? preference.desired_specializations.map((item) => item.id)
    : selectedCategories
  const locationIds = preference?.preferred_provinces?.length
    ? preference.preferred_provinces.map((item) => item.id)
    : selectedLocations

  const tiers = [
    tierParams(categoryIds, locationIds),
    tierParams(categoryIds, []),
    tierParams([], []),
  ]
  const seen = new Set()
  return tiers.filter((params) => {
    const key = params.toString()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
