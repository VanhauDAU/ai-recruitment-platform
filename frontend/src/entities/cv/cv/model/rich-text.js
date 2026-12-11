const EMPTY_MARKS = Object.freeze({})

function sameMarks(left = EMPTY_MARKS, right = EMPTY_MARKS) {
  const leftKeys = Object.keys(left).filter((key) => left[key] !== false && left[key] != null).sort()
  const rightKeys = Object.keys(right).filter((key) => right[key] !== false && right[key] != null).sort()
  return leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key])
}

export function normalizeRuns(runs = []) {
  const normalized = []
  for (const candidate of runs) {
    if (!candidate || typeof candidate.text !== 'string' || !candidate.text) continue
    const marks = Object.fromEntries(Object.entries(candidate.marks || {}).filter(([, value]) => value !== false && value != null))
    const previous = normalized.at(-1)
    if (previous && sameMarks(previous.marks, marks)) previous.text += candidate.text
    else normalized.push({ text: candidate.text, ...(Object.keys(marks).length ? { marks } : {}) })
  }
  return normalized
}

export function richTextV2(text = '') {
  return {
    format: 'rich_text_v2',
    content: text ? [{ type: 'paragraph', text, runs: [{ text }] }] : [],
  }
}

export function toRichTextV2(value) {
  if (value?.format === 'rich_text_v2') return value
  const content = Array.isArray(value?.content) ? value.content : []
  return {
    format: 'rich_text_v2',
    content: content.map((block) => ({
      type: block.type === 'bullet' ? 'bullet' : 'paragraph',
      text: block.text || '',
      runs: block.text ? [{ text: block.text }] : [],
      ...(block.align && block.align !== 'left' ? { align: block.align } : {}),
    })),
  }
}

export function setMarkInRange(value, start, end, mark, markValue = true) {
  const document = structuredClone(toRichTextV2(value))
  if (start >= end) return document
  let offset = 0
  document.content = document.content.map((block, blockIndex) => {
    const separator = blockIndex === document.content.length - 1 ? 0 : 1
    const blockStart = offset
    const blockEnd = blockStart + block.text.length
    offset = blockEnd + separator
    if (end <= blockStart || start >= blockEnd) return block
    let runOffset = blockStart
    const runs = []
    for (const run of block.runs) {
      const runStart = runOffset
      const runEnd = runStart + run.text.length
      runOffset = runEnd
      const selectionStart = Math.max(start, runStart) - runStart
      const selectionEnd = Math.min(end, runEnd) - runStart
      if (selectionStart > 0) runs.push({ text: run.text.slice(0, selectionStart), marks: run.marks })
      if (selectionEnd > selectionStart) {
        const marks = { ...(run.marks || {}) }
        if (markValue === false || markValue == null) delete marks[mark]
        else marks[mark] = markValue
        runs.push({ text: run.text.slice(selectionStart, selectionEnd), marks })
      }
      if (selectionEnd < run.text.length) runs.push({ text: run.text.slice(selectionEnd), marks: run.marks })
    }
    const normalized = normalizeRuns(runs)
    return { ...block, text: normalized.map((run) => run.text).join(''), runs: normalized }
  })
  return document
}

export function toggleBooleanMarkInRange(value, start, end, mark) {
  const document = toRichTextV2(value)
  let offset = 0
  let hasSelectedText = false
  let everySelectedRunHasMark = true
  for (let blockIndex = 0; blockIndex < document.content.length; blockIndex += 1) {
    const block = document.content[blockIndex]
    for (const run of block.runs) {
      const runStart = offset
      const runEnd = runStart + run.text.length
      if (end > runStart && start < runEnd) {
        hasSelectedText = true
        if (run.marks?.[mark] !== true) everySelectedRunHasMark = false
      }
      offset = runEnd
    }
    if (blockIndex < document.content.length - 1) offset += 1
  }
  return setMarkInRange(document, start, end, mark, !(hasSelectedText && everySelectedRunHasMark))
}

export function toggleBulletBlocks(value, startBlock, endBlock = startBlock) {
  const document = structuredClone(toRichTextV2(value))
  const selected = document.content.slice(startBlock, endBlock + 1)
  const nextType = selected.every((block) => block.type === 'bullet') ? 'paragraph' : 'bullet'
  document.content = document.content.map((block, index) => (
    index >= startBlock && index <= endBlock ? { ...block, type: nextType } : block
  ))
  return document
}

export function setBlockAlign(value, startBlock, endBlock, align) {
  const document = structuredClone(toRichTextV2(value))
  document.content = document.content.map((block, index) => {
    if (index < startBlock || index > endBlock) return block
    const { align: _previous, ...rest } = block
    return align && align !== 'left' ? { ...rest, align } : rest
  })
  return document
}

// Offset dùng chung với con trỏ của trình soạn thảo: các khối nối nhau bằng một ký tự phân cách.
function blockText(block) {
  return block.runs?.length ? block.runs.map((run) => run.text).join('') : block.text || ''
}

function blockSpans(value) {
  let offset = 0
  return toRichTextV2(value).content.map((block, index, blocks) => {
    const text = blockText(block)
    const span = { block, start: offset, end: offset + text.length }
    offset = span.end + (index < blocks.length - 1 ? 1 : 0)
    return span
  })
}

function blockRuns(block) {
  return block.runs?.length ? block.runs : [{ text: block.text || '' }]
}

function makeBlock(source, runs) {
  const normalized = normalizeRuns(runs)
  return {
    type: source.type === 'bullet' ? 'bullet' : 'paragraph',
    text: normalized.map((run) => run.text).join(''),
    runs: normalized,
    ...(source.align && source.align !== 'left' ? { align: source.align } : {}),
  }
}

function sliceRuns(block, from, to) {
  const runs = []
  let offset = 0
  for (const run of blockRuns(block)) {
    const start = Math.max(from, offset) - offset
    const end = Math.min(to, offset + run.text.length) - offset
    if (end > start) runs.push({ text: run.text.slice(start, end), marks: run.marks })
    offset += run.text.length
  }
  return runs
}

export function richTextLength(value) {
  return blockSpans(value).at(-1)?.end || 0
}

export function isInsideRichTextBlock(value, offset) {
  return blockSpans(value).some((span) => offset > span.start && offset < span.end)
}

export function sliceRichText(value, start = 0, end = Number.POSITIVE_INFINITY) {
  const content = []
  for (const span of blockSpans(value)) {
    const from = Math.max(start, span.start)
    const to = Math.min(end, span.end)
    if (to > from || (span.start === span.end && span.start >= start && span.start < end)) {
      content.push(makeBlock(span.block, sliceRuns(span.block, from - span.start, to - span.start)))
    }
  }
  return { format: 'rich_text_v2', content }
}

function joinBlocks(left, right) {
  return makeBlock(left, [...blockRuns(left), ...blockRuns(right)])
}

// Ghép lại đoạn văn bản người dùng sửa trong một mảnh (một phần mô tả nằm trên một trang) vào mô tả đầy đủ.
export function replaceRichTextRange(value, start, end, replacement) {
  const total = richTextLength(value)
  const from = Math.min(Math.max(0, start), total)
  const to = Math.min(Math.max(from, end ?? total), total)
  const blocks = sliceRichText(value, 0, from).content
  let middle = toRichTextV2(replacement).content.filter((block) => blockText(block))
  if (isInsideRichTextBlock(value, from) && blocks.length && middle.length) {
    blocks.push(joinBlocks(blocks.pop(), middle[0]))
    middle = middle.slice(1)
  }
  blocks.push(...middle)
  const tail = sliceRichText(value, to).content
  if (isInsideRichTextBlock(value, to) && blocks.length && tail.length) blocks.push(joinBlocks(blocks.pop(), tail.shift()))
  blocks.push(...tail)
  return { format: 'rich_text_v2', content: blocks.filter((block) => block.text) }
}
