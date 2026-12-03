import { useQuery } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { bannerQueries, EMPLOYER_DASHBOARD_PLACEMENT, normalizePublicUrl } from '@/entities/content/banner'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { chunkItems, usePagedDrag } from '@/shared/hooks/use-paged-drag'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { Skeleton } from '@/shared/ui/core'
import PagedTrack from '@/shared/ui/PagedTrack'
import './promo-banners.css'

const AUTO_SLIDE_MS = 5000

// Chỉ dừng tự chuyển khi focus bằng bàn phím: bấm chuột vào mũi tên hay banner cũng
// để lại focus, nếu tính cả thì carousel đứng yên tới khi người dùng bấm ra ngoài.
function isKeyboardFocus(element) {
  try {
    return element.matches(':focus-visible')
  } catch {
    return true
  }
}

const loading = (
  <div className="promo-banners promo-banners__page" aria-busy="true">
    <Skeleton height="auto" radius={8} className="promo-banners__skeleton" />
    <Skeleton height="auto" radius={8} className="promo-banners__skeleton promo-banners__skeleton-extra" />
  </div>
)

/**
 * Dải banner quảng bá admin đặt ở vị trí `employer_dashboard`: 2 banner một trang (1 trên
 * điện thoại), tự chuyển trang mỗi 5 giây và quay vòng; dừng khi rê chuột, khi focus bên trong,
 * khi đang kéo, khi tab ẩn hoặc khi người dùng bật giảm chuyển động. Bấm banner mở tab mới.
 * Lỗi tải hay chưa có banner thì không chiếm chỗ trên Bảng tin.
 */
export default function EmployerPromoBanners() {
  const { data: banners = [], isPending } = useQuery(bannerQueries.public(EMPLOYER_DASHBOARD_PLACEMENT))
  if (isPending) return loading
  if (banners.length === 0) return null
  return <PromoCarousel banners={banners} />
}

function PromoCarousel({ banners }) {
  const perPage = useMediaQuery('(min-width: 768px)') ? 2 : 1
  const pages = useMemo(() => chunkItems(banners, perPage), [banners, perPage])
  const { page, dragOffset, isDragging, goPrev, goNext, dragHandlers } = usePagedDrag(pages.length, { loop: true })
  const reducedMotion = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const paged = pages.length > 1

  useEffect(() => {
    if (!paged || hovered || focused || isDragging || reducedMotion) return
    const timer = setInterval(() => {
      if (!document.hidden) goNext()
    }, AUTO_SLIDE_MS)
    return () => clearInterval(timer)
  }, [paged, hovered, focused, isDragging, reducedMotion, goNext])

  return (
    <section
      aria-roledescription="carousel"
      aria-label={m.ui_banner_carousel()}
      className="promo-banners"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(isKeyboardFocus(event.target))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      <div className={paged ? 'promo-banners__drag' : undefined} {...(paged ? dragHandlers : {})}>
        <PagedTrack groups={pages} page={page} dragOffset={dragOffset} isDragging={isDragging} className="">
          {(group, index) => (
            <div
              role="group"
              aria-roledescription="slide"
              aria-label={m.ui_banner_slide({ index: index + 1, total: pages.length })}
              className="promo-banners__page"
            >
              {group.map((banner) => (
                <a
                  key={banner.id}
                  href={normalizePublicUrl(banner.cta_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={banner.title}
                  draggable={false}
                  className="promo-banners__link"
                >
                  <img
                    src={banner.image_url}
                    alt={banner.title}
                    loading={index <= page + 1 ? 'eager' : 'lazy'}
                    draggable={false}
                    className="promo-banners__img"
                  />
                </a>
              ))}
            </div>
          )}
        </PagedTrack>
      </div>
      {paged && (
        <>
          <button type="button" onClick={goPrev} aria-label={m.ui_banner_previous()} className="promo-banners__arrow promo-banners__arrow--prev">
            <ChevronLeftIcon aria-hidden />
          </button>
          <button type="button" onClick={goNext} aria-label={m.ui_banner_next()} className="promo-banners__arrow promo-banners__arrow--next">
            <ChevronRightIcon aria-hidden />
          </button>
        </>
      )}
    </section>
  )
}
