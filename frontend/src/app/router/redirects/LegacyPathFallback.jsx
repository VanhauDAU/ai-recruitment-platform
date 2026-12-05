import { Navigate, useLocation } from 'react-router'
import NotFound from '@/pages/common/not-found/NotFound'
import { resolveLegacyPath } from './legacy-paths'

export default function LegacyPathFallback() {
  const { pathname, search, hash } = useLocation()
  const target = resolveLegacyPath(pathname)
  if (!target) return <NotFound />
  const url = `${target}${search}${hash}`
  if (/^https?:\/\//.test(target)) {
    window.location.replace(url)
    return null
  }
  return <Navigate to={url} replace />
}
