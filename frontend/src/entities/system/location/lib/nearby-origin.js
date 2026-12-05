const STORAGE_KEY = 'procv.nearby_origin'

export function readNearbyOrigin() {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null')
    return Number.isFinite(value?.latitude) && Number.isFinite(value?.longitude) ? value : null
  } catch {
    return null
  }
}

export function saveNearbyOrigin(origin) {
  try {
    if (origin) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(origin))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
  }
}
