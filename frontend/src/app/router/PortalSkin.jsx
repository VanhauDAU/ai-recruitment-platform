import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { getCurrentPortal } from '@/shared/config/portals'

export default function PortalSkin() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    if (pathname === '/__ui') return undefined
    const root = document.documentElement
    if (getCurrentPortal() === 'main') root.dataset.skin = 'candidate'
    else delete root.dataset.skin
    return undefined
  }, [pathname])
  return null
}
