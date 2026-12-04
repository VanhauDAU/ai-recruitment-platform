import { useMemo } from 'react'
import { useSiteSetting } from './use-site-settings'

const VIETMAP_HOST = 'maps.vietmap.vn'
const VIETMAP_STYLE_PATH = /^\/maps\/styles\/([a-z]+)\/style\.json$/
const VIETMAP_MAX_ZOOM = 18

export function vietmapRasterStyle(url, pixelRatio = 1) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  const kind = parsed.pathname.match(VIETMAP_STYLE_PATH)?.[1]
  const key = parsed.searchParams.get('apikey')
  if (parsed.protocol !== 'https:' || parsed.hostname !== VIETMAP_HOST || !kind || !key) return null
  const scale = pixelRatio > 1 ? '@2x' : ''
  return {
    version: 8,
    sources: {
      vietmap: {
        type: 'raster',
        tiles: [`https://${VIETMAP_HOST}/maps/tiles/${kind}/{z}/{x}/{y}${scale}.png?apikey=${encodeURIComponent(key)}`],
        tileSize: 256,
        maxzoom: VIETMAP_MAX_ZOOM,
      },
    },
    layers: [{ id: 'vietmap', type: 'raster', source: 'vietmap' }],
  }
}

export function useBasemap() {
  const url = useSiteSetting('map_style_url')
  const attribution = useSiteSetting('map_attribution')
  return useMemo(() => {
    const style = vietmapRasterStyle(url, typeof window === 'undefined' ? 1 : window.devicePixelRatio)
    return style && { id: url, style, attribution }
  }, [url, attribution])
}
