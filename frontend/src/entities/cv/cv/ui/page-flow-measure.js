import { bodyRowOf, choosePageBreaks, describeCut } from '../model/page-flow'

// Đo lớp dòng chảy ẩn (toàn bộ CV trên một trang cao vô hạn, cùng markup với PDF) để tìm điểm ngắt trang.

function px(style, key) {
  return Number.parseFloat(style[key]) || 0
}

function innerHeight(element) {
  if (!element) return 0
  const style = globalThis.getComputedStyle(element)
  return element.clientHeight - px(style, 'paddingTop') - px(style, 'paddingBottom') - 1
}

function clientRects(range) {
  return typeof range.getClientRects === 'function' ? [...range.getClientRects()].filter((rect) => rect.height > 0) : []
}

function lineBoxes(element) {
  const range = element.ownerDocument.createRange()
  range.selectNodeContents(element)
  const lines = []
  for (const rect of clientRects(range).sort((left, right) => left.top - right.top)) {
    const line = lines.at(-1)
    if (line && (rect.top + rect.bottom) / 2 < line.bottom) {
      line.top = Math.min(line.top, rect.top)
      line.bottom = Math.max(line.bottom, rect.bottom)
    } else lines.push({ top: rect.top, bottom: rect.bottom })
  }
  return lines
}

function textNodes(element) {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  return nodes
}

// Ký tự đầu tiên nằm dưới ranh giới dòng: tìm nhị phân vì tâm ký tự tăng dần theo dòng.
function lineStartOffset({ element, base, boundary }) {
  const nodes = textNodes(element)
  const starts = []
  let total = 0
  for (const node of nodes) {
    starts.push(total)
    total += node.textContent.length
  }
  const range = element.ownerDocument.createRange()
  const center = (index) => {
    for (let probe = index; probe < total; probe += 1) {
      let nodeIndex = nodes.length - 1
      while (starts[nodeIndex] > probe) nodeIndex -= 1
      const local = probe - starts[nodeIndex]
      range.setStart(nodes[nodeIndex], local)
      range.setEnd(nodes[nodeIndex], local + 1)
      const rect = clientRects(range)[0]
      if (rect) return (rect.top + rect.bottom) / 2
    }
    return Number.POSITIVE_INFINITY
  }
  let low = 0
  let high = total
  while (low < high) {
    const middle = (low + high) >> 1
    if (center(middle) >= boundary) high = middle
    else low = middle + 1
  }
  return low > 0 && low < total ? base + low : null
}

function regionFlow(element, region, scale) {
  const rect = element.getBoundingClientRect()
  const style = globalThis.getComputedStyle(element)
  const origin = rect.top + (px(style, 'paddingTop') + px(style, 'borderTopWidth')) * scale
  const y = (value) => (value - origin) / scale
  const sectionIndex = new Map(region.sections.map((section, index) => [section.instance_id, index]))
  const candidates = []
  let height = 0
  let sectionBottom = null
  for (const sectionElement of element.querySelectorAll(':scope > [data-section-id]')) {
    const s = sectionIndex.get(sectionElement.dataset.sectionId)
    if (s === undefined) continue
    const section = region.sections[s]
    const box = sectionElement.getBoundingClientRect()
    if (sectionBottom !== null) candidates.push({ y: y(box.top), end: sectionBottom, at: { s, i: 0, o: 0 } })
    const itemIndex = new Map(section.items.map((item, index) => [`${section.instance_id}:${item.item_id}`, index]))
    let itemBottom = null
    for (const itemElement of sectionElement.querySelectorAll('[data-cv-item-id]')) {
      const i = itemIndex.get(itemElement.dataset.cvItemId)
      if (i === undefined) continue
      const itemBox = itemElement.getBoundingClientRect()
      if (itemBottom !== null) candidates.push({ y: y(itemBox.top), end: itemBottom, at: { s, i, o: 0 } })
      let blockBottom = null
      for (const blockElement of itemElement.querySelectorAll('[data-cv-block]')) {
        const base = Number(blockElement.dataset.cvBlock)
        const blockBox = blockElement.getBoundingClientRect()
        if (blockBottom !== null && base > 0) candidates.push({ y: y(blockBox.top), end: blockBottom, at: { s, i, o: base } })
        const lines = lineBoxes(blockElement)
        for (let index = 1; index < lines.length; index += 1) {
          const boundary = (lines[index - 1].bottom + lines[index].top) / 2
          candidates.push({ y: y(boundary), end: y(boundary), at: { s, i, o: null }, line: { element: blockElement, base, boundary } })
        }
        blockBottom = y(blockBox.bottom)
      }
      itemBottom = y(itemBox.bottom)
    }
    sectionBottom = y(box.bottom)
    height = sectionBottom
  }
  return { candidates: candidates.sort((left, right) => left.y - right.y), height }
}

export function measurePageCuts(root, projection) {
  const flow = root?.querySelector('[data-cv-flow="flow"]')
  if (!flow?.offsetWidth) return null
  const scale = flow.getBoundingClientRect().width / flow.offsetWidth || 1
  const row = bodyRowOf(projection)
  const cuts = {}
  for (const region of projection.regions.filter((candidate) => (candidate.row ?? 0) === row)) {
    const selector = `[data-cv-region="${region.id}"]`
    const element = flow.querySelector(selector)
    if (!element) continue
    const first = innerHeight(root.querySelector(`[data-cv-flow="first"] ${selector}`))
    const next = innerHeight(root.querySelector(`[data-cv-flow="next"] ${selector}`))
    if (first <= 0 || next <= 0) return null
    const { candidates, height } = regionFlow(element, region, scale)
    cuts[region.id] = choosePageBreaks(candidates, height, (page) => (page ? next : first))
      .map((candidate) => (candidate.line ? { ...candidate.at, o: lineStartOffset(candidate.line) } : candidate.at))
      .filter((cut) => cut.o !== null)
      .map((cut) => describeCut(region, cut))
  }
  return cuts
}

// Vị trí của ô đang gõ trong một cách chia trang: nếu đổi (sang trang khác, mảnh mô tả khác) thì
// trình soạn thảo giữ cách chia cũ đến khi rời ô, tránh dựng lại ô đang có con trỏ.
export function focusSignature(pages, element) {
  const pageNumber = Number(element?.closest?.('[data-cv-page]')?.dataset.cvPage)
  if (!pageNumber) return null
  const sectionId = element.closest('[data-section-id]')?.dataset.sectionId
  if (!sectionId) return 'header'
  const itemId = element.closest('[data-cv-item-id]')?.dataset.cvItemId?.slice(sectionId.length + 1)
  const section = pages[pageNumber - 1]?.regions.flatMap((region) => region.sections).find((candidate) => candidate.instance_id === sectionId)
  if (!section) return 'missing'
  return JSON.stringify([Boolean(section.continued), itemId ? section.items.some((item) => item.item_id === itemId) : null, itemId ? section.slices?.[itemId] || null : null])
}
