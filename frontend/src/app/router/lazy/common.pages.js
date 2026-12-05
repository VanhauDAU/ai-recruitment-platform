/* oxlint-disable react/only-export-components -- Lazy route registry exports component values. */
import { lazy } from 'react'

export const LegacyPathFallbackPage = lazy(() => import('../redirects/LegacyPathFallback'))

export const UiGalleryPage = import.meta.env.PROD ? null : lazy(() => import('@/pages/common/ui-gallery/UiGallery'))
