import api from '@/shared/api/client'
import { fetchAllPages } from '@/shared/api/pagination'

export async function getProvinces() {
  return fetchAllPages('/public/locations/', { level: 'province' })
}

export async function getWards(provinceId) {
  return fetchAllPages('/public/locations/', { level: 'ward', parent: provinceId })
}

export async function getLocationsByIds(ids = []) {
  if (!ids.length) return []
  return fetchAllPages('/public/locations/', { ids: ids.join(',') })
}

export async function searchGeoPlaces(query, focus, { signal } = {}) {
  const params = { q: query }
  if (focus) Object.assign(params, { lat: focus.latitude, lng: focus.longitude })
  const { data } = await api.get('/public/locations/geo/autocomplete/', { params, signal })
  return data
}

export async function resolveGeoPlace(ref) {
  const { data } = await api.get('/public/locations/geo/place/', { params: { ref } })
  return data
}

export async function getGeoWard(slug) {
  const { data } = await api.get(`/public/locations/geo/wards/${encodeURIComponent(slug)}/`)
  return data
}
