import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { locationQueries, readNearbyOrigin, saveNearbyOrigin } from '@/entities/system/location'

export default function useNearbyOrigin(wardSlug) {
  const [sessionOrigin, setSessionOrigin] = useState(readNearbyOrigin)
  const wardQuery = useQuery({
    ...locationQueries.geoWard(wardSlug),
    retry: false,
  })

  const ward = wardQuery.data
  const wardOrigin = useMemo(() => ward && {
    latitude: ward.latitude,
    longitude: ward.longitude,
    label: ward.ward_name,
    source: 'ward',
    wardSlug,
  }, [ward, wardSlug])
  const origin = (wardSlug ? wardOrigin : sessionOrigin) || null

  useEffect(() => {
    if (wardOrigin) saveNearbyOrigin(wardOrigin)
  }, [wardOrigin])

  const setOrigin = useCallback((next) => {
    saveNearbyOrigin(next)
    setSessionOrigin(next)
  }, [])

  return { origin, setOrigin }
}
