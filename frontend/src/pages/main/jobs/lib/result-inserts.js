/**
 * Vị trí khối chèn giữa danh sách (kiểu TopCV): thẻ gợi ý phường/xã ở khoảng 35–70% danh sách
 * (cố định theo bộ địa điểm), banner sau tin thứ 5, "Ứng viên cũng tìm kiếm" sau tin thứ 10
 * và né hai vị trí kia nếu trùng. Trả `termsIndex = null` khi không chèn.
 */
export function resultInsertPositions({ resultCount, locationKey, hasRelatedTerms }) {
  const wardIndex = wardSuggestionIndex(resultCount, locationKey)
  if (resultCount <= 2) return { wardIndex, bannerIndex: null, termsIndex: null }
  const bannerIndex = Math.min(5, resultCount)
  let termsIndex = hasRelatedTerms ? Math.min(10, resultCount) : 0
  if (termsIndex === bannerIndex || termsIndex === wardIndex) termsIndex -= 1
  return { wardIndex, bannerIndex, termsIndex: termsIndex > 0 && termsIndex !== bannerIndex ? termsIndex : null }
}

function wardSuggestionIndex(resultCount, locationKey) {
  if (resultCount < 3) return 1
  const min = Math.max(1, Math.floor(resultCount * 0.35))
  const max = Math.max(min, Math.floor(resultCount * 0.7))
  const hash = locationKey.split('').reduce((sum, char) => sum + char.charCodeAt(0), resultCount)
  return min + (hash % (max - min + 1))
}
