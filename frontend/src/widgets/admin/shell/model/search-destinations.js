import { foldText } from '@/shared/lib/text'

/**
 * Kết quả tìm nhanh: mọi từ của câu tìm phải có trong đường dẫn (breadcrumb) của đích, bỏ dấu.
 * Đích có nhãn bắt đầu bằng câu tìm xếp trước, rồi nhãn chứa câu tìm; bằng nhau giữ thứ tự menu.
 */
export function searchDestinations(destinations, query) {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  if (!words.length) return destinations
  const phrase = words.join(' ')
  return destinations
    .map((destination, order) => {
      const label = foldText(destination.label)
      const haystack = foldText(destination.breadcrumb.join(' '))
      if (!words.every((word) => haystack.includes(word))) return null
      const rank = label.startsWith(phrase) ? 0 : label.includes(phrase) ? 1 : 2
      return { destination, rank, order }
    })
    .filter(Boolean)
    .sort((left, right) => left.rank - right.rank || left.order - right.order)
    .map(({ destination }) => destination)
}
