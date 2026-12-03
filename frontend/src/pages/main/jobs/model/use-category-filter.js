import { useMemo, useState } from 'react'
import { buildCategoryTree, nodeCheckState, selectedLeafSet, toggleCategoryIds } from '@/entities/job/job'

/**
 * Bộ lọc ngành nghề dạng cây của trang việc làm: trạng thái chọn của cha/con (checked/
 * indeterminate theo tập lá đang chọn), bật/tắt một nút và trạng thái mở rộng nhóm.
 */
export default function useCategoryFilter({ categories, selectedCategories, setCommaParam }) {
  const [expandedGroups, setExpandedGroups] = useState({})
  const [showAllGroups, setShowAllGroups] = useState(false)
  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories])
  const selectedLeaves = useMemo(
    () => selectedLeafSet(selectedCategories, categoryTree.leavesUnder),
    [selectedCategories, categoryTree],
  )

  return {
    groups: categoryTree.groups,
    childrenOf: categoryTree.childrenOf,
    expandedGroups,
    setExpandedGroups,
    showAllGroups,
    setShowAllGroups,
    checkState: (id) => nodeCheckState(id, selectedLeaves, categoryTree.leavesUnder),
    toggle: (id) => setCommaParam('cat', toggleCategoryIds(id, selectedCategories, categoryTree)),
    /** "Xem tất cả ngành" ở Khám phá nhanh: mở hết nhóm và cuộn tới bộ lọc ngành. */
    openAll: () => {
      setShowAllGroups(true)
      document.getElementById('cat-filter')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    },
  }
}
