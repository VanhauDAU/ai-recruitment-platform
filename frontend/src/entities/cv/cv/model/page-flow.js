import { toRichTextV2 } from './rich-text'

// Chia trang theo dòng chảy nội dung đo một lần (không phụ thuộc kết quả chia trang nên không dao động).
// Điểm cắt `{ s, i, o }` nằm trước mục `s`, trước nội dung `i` của mục đó, hoặc giữa mô tả của nội dung `i`
// tại offset `o` (cùng hệ offset con trỏ của trình soạn thảo). Phần sau điểm cắt sang trang kế.

const START = Object.freeze({ s: 0, i: 0, o: 0 })
const ESTIMATED_PAGE_HEIGHT = 900

export function bodyRowOf(projection) {
  return Math.max(...projection.regions.map((region) => region.row ?? 0))
}

export function descriptionText(item) {
  return toRichTextV2(item?.description).content
    .map((block) => (block.runs?.length ? block.runs.map((run) => run.text).join('') : block.text || ''))
    .join('\n')
}

// Điểm cắt giữa mô tả nhớ đoạn chữ ngay sau nó: khi người dùng gõ phía trước điểm cắt trong lúc trang
// đang được giữ nguyên, điểm cắt dịch theo để mảnh trang sau không lặp hay mất chữ.
export function describeCut(region, cut) {
  if (!cut.o) return { s: cut.s, i: cut.i, o: 0 }
  const text = descriptionText(region.sections[cut.s]?.items[cut.i])
  return { ...cut, total: text.length, after: text.slice(cut.o, cut.o + 24) }
}

function resolveCut(region, cut) {
  if (!cut.o || cut.after === undefined) return cut
  const text = descriptionText(region.sections[cut.s]?.items[cut.i])
  if (text.slice(cut.o, cut.o + cut.after.length) === cut.after) return cut
  const shifted = text.length - (cut.total - cut.o)
  if (shifted > 0 && text.slice(shifted, shifted + cut.after.length) === cut.after) return { ...cut, o: shifted }
  return { ...cut, o: Math.min(cut.o, Math.max(0, text.length - 1)) }
}

function estimatedSectionHeight(section) {
  const lines = section.items.reduce((total, item) => total + 3 + Math.ceil(JSON.stringify(item.description || item.value || '').length / 90), 4)
  return Math.max(72, lines * 14)
}

// Ước lượng trước khi đo được (lần vẽ đầu, môi trường không có layout): chỉ cắt giữa các mục.
export function estimatePageCuts(projection) {
  const row = bodyRowOf(projection)
  return Object.fromEntries(projection.regions.filter((region) => (region.row ?? 0) === row).map((region) => {
    const cuts = []
    let used = 0
    region.sections.forEach((section, index) => {
      const height = estimatedSectionHeight(section)
      if (used && used + height > ESTIMATED_PAGE_HEIGHT) {
        cuts.push({ s: index, i: 0, o: 0 })
        used = 0
      }
      used += height
    })
    return [region.id, cuts]
  }))
}

// `candidates`: điểm có thể ngắt, `y` là nơi trang sau bắt đầu, `end` là đáy phần nội dung phía trên.
export function choosePageBreaks(candidates, height, capacityOf) {
  const chosen = []
  let start = 0
  while (height - start > capacityOf(chosen.length) + 0.5) {
    const limit = start + capacityOf(chosen.length)
    const ahead = candidates.filter((candidate) => candidate.y > start + 1)
    const fitting = ahead.filter((candidate) => candidate.end <= limit)
    const next = fitting.at(-1) || ahead[0]
    if (!next) break
    chosen.push(next)
    start = next.y
  }
  return chosen
}

function before(left, right) {
  return left.s !== right.s ? left.s < right.s : left.i !== right.i ? left.i < right.i : left.o < right.o
}

function regionPage(region, from, to) {
  const sections = []
  region.sections.forEach((section, index) => {
    if (index < from.s || (to && !before({ s: index, i: 0, o: 0 }, to))) return
    const first = index === from.s ? from : null
    const last = to && index === to.s ? to : null
    const items = []
    const slices = {}
    section.items.forEach((item, itemIndex) => {
      if (first && itemIndex < first.i) return
      if (last && !before({ s: index, i: itemIndex, o: 0 }, last)) return
      items.push(item)
      const start = first && itemIndex === first.i ? first.o : 0
      const end = last && itemIndex === last.i && last.o ? last.o : null
      if (start || end !== null) slices[item.item_id] = { start, end }
    })
    sections.push({
      ...section,
      items,
      ...(first && (first.i || first.o) ? { continued: true } : {}),
      ...(Object.keys(slices).length ? { slices } : {}),
    })
  })
  return sections
}

export function buildPages(projection, cutsByRegion = {}) {
  const row = bodyRowOf(projection)
  const resolved = Object.fromEntries(projection.regions.map((region) => [
    region.id,
    (cutsByRegion[region.id] || []).map((cut) => resolveCut(region, cut)),
  ]))
  const pageCount = 1 + Math.max(0, ...Object.values(resolved).map((cuts) => cuts.length))
  return Array.from({ length: pageCount }, (_, index) => ({
    number: index + 1,
    regions: projection.regions.map((region) => {
      if ((region.row ?? 0) < row) return { ...region, sections: index === 0 ? region.sections : [] }
      const cuts = resolved[region.id]
      if (index > cuts.length) return { ...region, sections: [] }
      return { ...region, sections: regionPage(region, index ? cuts[index - 1] : START, cuts[index]) }
    }),
  }))
}
