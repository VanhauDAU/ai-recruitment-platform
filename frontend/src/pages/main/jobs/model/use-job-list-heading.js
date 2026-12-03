import { useState } from 'react'
import { formatNumber } from '@/entities/job/job'
import { getIntlLocale } from '@/shared/config/i18n'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import { buildJobListTitle } from '../lib/job-page-title'
import { formatLocationGroups } from '../lib/job-list-params'

/** Chuỗi ngành từ gốc tới ngành đang chọn (chỉ khi chọn đúng một ngành) cho breadcrumb/H1. */
function categoryChain(categories, selectedCategories) {
  if (selectedCategories.length !== 1) return []
  const byId = Object.fromEntries(categories.map((category) => [category.id, category]))
  const chain = []
  let current = byId[selectedCategories[0]]
  while (current) {
    chain.unshift(current)
    current = byId[current.parent]
  }
  return chain
}

/**
 * Nhãn ngữ cảnh của trang việc làm (từ khóa, ngành hoặc địa điểm) cho H1, tiêu đề tab và
 * mô tả SEO. Ngày "[Update …]" lấy lúc mở trang để render không đọc đồng hồ.
 */
export default function useJobListHeading({ categories, count, loading, searchParams, selectedCategories, selectedLocationGroups }) {
  const [openedAt] = useState(() => new Date())
  const catChain = categoryChain(categories, selectedCategories)
  const catName = catChain.at(-1)?.name || null
  const locationSummary = formatLocationGroups(selectedLocationGroups)
  const fullLocationSummary = formatLocationGroups(selectedLocationGroups, { maxGroups: Infinity, maxWards: Infinity })
  const locationContext = locationSummary ? `tại ${locationSummary} mới (sau sáp nhập)` : ''
  const fullLocationContext = fullLocationSummary ? `tại ${fullLocationSummary} mới (sau sáp nhập)` : ''
  const searchLabel = searchParams.get('search') || ''
  const fullContextLabel = searchLabel || catName || fullLocationContext

  useDocumentMetadata(
    {
      title: buildJobListTitle({
        count: formatNumber(count),
        contextLabel: searchLabel || catName || (locationSummary ? `tại ${locationSummary}` : ''),
        loading,
      }),
      description: fullContextLabel
        ? `Tìm việc làm ${fullContextLabel} mới nhất trên ProCV.`
        : 'Tìm kiếm việc làm mới nhất theo ngành nghề, địa điểm và kinh nghiệm trên ProCV.',
      canonicalPath: window.location.pathname,
    },
  )

  return {
    catChain,
    contextLabel: searchLabel || catName || locationContext,
    fullContextLabel,
    fullLocationSummary,
    isLocationContext: !searchLabel && !catName && Boolean(locationContext),
    locationSummary,
    searchLabel,
    updateLabel: `[Update ${openedAt.toLocaleDateString(getIntlLocale())}]`,
  }
}
