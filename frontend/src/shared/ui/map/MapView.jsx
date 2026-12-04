import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { AttributionControl, Map as MapLibreMap, Marker, NavigationControl, prewarm, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { circleBounds, circlePolygon, VIETNAM_CENTER } from '@/shared/lib/geo'
import './map.css'

const RADIUS_SOURCE = 'radius'

setWorkerUrl(workerUrl)
prewarm()

function pinElement({ kind, label, count, active, title }) {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = `map-pin map-pin--${kind}${active ? ' map-pin--active' : ''}`
  if (title) element.setAttribute('aria-label', title)
  const head = document.createElement('span')
  head.className = 'map-pin__head'
  if (count > 1) head.textContent = String(count)
  element.append(head)
  if (label) {
    const text = document.createElement('span')
    text.className = 'map-pin__label'
    text.textContent = label
    element.append(text)
  }
  return element
}

function radiusData(origin, radiusKm) {
  const features = origin && radiusKm
    ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circlePolygon(origin, radiusKm)] } }]
    : []
  return { type: 'FeatureCollection', features }
}

export default function MapView({
  mapStyle,
  attribution,
  origin,
  radiusKm,
  points = [],
  originLabel,
  onOriginChange,
  onPointClick,
  initialZoom = 5,
  fitPoints = false,
  className = '',
}) {
  const containerRef = useRef(null)
  const [map, setMap] = useState(null)
  const changeOrigin = useEffectEvent((position) => onOriginChange?.(position))
  const clickPoint = useEffectEvent((point) => onPointClick?.(point))
  const canMoveOrigin = Boolean(onOriginChange)

  useEffect(() => {
    let instance = null
    const timer = setTimeout(() => {
      const center = origin || VIETNAM_CENTER
      instance = new MapLibreMap({
        container: containerRef.current,
        style: mapStyle,
        center: [center.longitude, center.latitude],
        zoom: origin ? 12 : initialZoom,
        attributionControl: false,
      })
      instance.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
      instance.addControl(
        new AttributionControl({ compact: true, customAttribution: attribution || undefined }),
        'bottom-right',
      )
      instance.on('load', () => {
        instance.addSource(RADIUS_SOURCE, { type: 'geojson', data: radiusData(null) })
        instance.addLayer({ id: 'radius-fill', type: 'fill', source: RADIUS_SOURCE, paint: { 'fill-color': '#1d4f91', 'fill-opacity': 0.05 } })
        instance.addLayer({
          id: 'radius-line',
          type: 'line',
          source: RADIUS_SOURCE,
          paint: { 'line-color': '#1d4f91', 'line-width': 1.5, 'line-dasharray': [2, 2] },
        })
        instance.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
        setMap(instance)
      })
      instance.on('click', (event) => {
        changeOrigin({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })
      })
    })
    return () => {
      clearTimeout(timer)
      instance?.remove()
      setMap(null)
    }
    // Bản đồ tạo một lần; cấu hình bản đồ đổi thì trang tự remount bằng `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!map) return undefined
    map.getSource(RADIUS_SOURCE)?.setData(radiusData(origin, radiusKm))
    if (!origin) return undefined
    const marker = new Marker({
      element: pinElement({ kind: 'origin', title: originLabel }),
      anchor: 'bottom',
      draggable: canMoveOrigin,
    })
      .setLngLat([origin.longitude, origin.latitude])
      .addTo(map)
    marker.getElement().addEventListener('click', (event) => event.stopPropagation())
    marker.on('dragend', () => {
      const { lat, lng } = marker.getLngLat()
      changeOrigin({ latitude: lat, longitude: lng })
    })
    if (radiusKm) map.fitBounds(circleBounds(origin, radiusKm), { padding: 24, duration: 400 })
    else if (!fitPoints) map.easeTo({ center: [origin.longitude, origin.latitude], zoom: 15, duration: 400 })
    return () => marker.remove()
  }, [map, origin, radiusKm, originLabel, fitPoints, canMoveOrigin])

  useEffect(() => {
    if (!map) return undefined
    const markers = points.map((point) => {
      const element = pinElement({ kind: 'job', ...point })
      element.addEventListener('click', (event) => {
        event.stopPropagation()
        clickPoint(point)
      })
      return new Marker({ element, anchor: 'bottom' })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map)
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [map, points])

  useEffect(() => {
    if (!map || !fitPoints || !points.length) return
    const coordinates = [...points, ...(origin ? [origin] : [])].map((p) => [p.longitude, p.latitude])
    const bounds = coordinates.reduce(
      ([[w, s], [e, n]], [lng, lat]) => [[Math.min(w, lng), Math.min(s, lat)], [Math.max(e, lng), Math.max(n, lat)]],
      [coordinates[0], coordinates[0]],
    )
    map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 })
  }, [map, fitPoints, points, origin])

  return <div ref={containerRef} className={`map-view ${className}`} />
}
