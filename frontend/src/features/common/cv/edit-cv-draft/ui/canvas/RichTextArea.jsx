import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { setBlockAlign, setMarkInRange, toRichTextV2, toggleBooleanMarkInRange, toggleBulletBlocks } from '@/entities/cv/cv'
import { domToRichText, renderRichText, restoreSelectionOffsets, selectionOffsets } from '../../model/rich-text-dom'
import { SHORTCUT_MARKS, clearFormatTarget, isFormatToolbarFocus, setFormatTarget } from '../../model/format-target'
import './RichTextArea.css'

function selectedBlockRange(value, offsets) {
  let cursor = 0
  let startBlock = 0
  let endBlock = value.content.length - 1
  for (let index = 0; index < value.content.length; index += 1) {
    const blockEnd = cursor + value.content[index].text.length
    if (offsets.start >= cursor && offsets.start <= blockEnd) startBlock = index
    if (offsets.end >= cursor && offsets.end <= blockEnd) { endBlock = index; break }
    cursor = blockEnd + 1
  }
  return { startBlock, endBlock }
}

function marksAtSelection(value, offsets) {
  const selected = []
  let cursor = 0
  for (let blockIndex = 0; blockIndex < value.content.length; blockIndex += 1) {
    for (const run of value.content[blockIndex].runs || []) {
      const start = cursor
      const end = start + run.text.length
      const intersects = offsets.start === offsets.end
        ? offsets.start >= start && offsets.start <= end
        : offsets.end > start && offsets.start < end
      if (intersects) selected.push(run.marks || {})
      cursor = end
    }
    if (blockIndex < value.content.length - 1) cursor += 1
  }
  const common = {}
  for (const key of ['bold', 'italic', 'underline', 'font_family', 'font_size_pt', 'color']) {
    const values = selected.map((marks) => marks[key])
    if (values.length && values.every((entry) => entry === values[0]) && values[0] != null) common[key] = values[0]
  }
  return common
}

// Đoạn mô tả nhiều dòng sửa tại chỗ; định dạng theo vùng bôi đen qua thanh định
// dạng cố định. Không padding/chiều cao tối thiểu: cao đúng như đoạn văn in ra.
export default function RichTextArea({ value, ariaLabel, placeholder, className = '', onCommit, registerPendingEdit, defaultFontSizePt = 11 }) {
  const rootRef = useRef(null)
  const timerRef = useRef(null)
  const focusedRef = useRef(false)
  const frameRef = useRef(0)
  // Vùng bôi đen gần nhất trong ô: bấm vào ô cỡ chữ trên thanh làm mất vùng chọn
  // của trình duyệt nhưng lệnh vẫn phải áp đúng đoạn đã bôi đen.
  const selectionRef = useRef(null)
  // JSON của nội dung DOM ở lần đồng bộ gần nhất với document.
  const syncedRef = useRef(null)
  const onCommitRef = useRef(onCommit)
  useLayoutEffect(() => { onCommitRef.current = onCommit })
  const current = useMemo(() => toRichTextV2(value), [value])

  const commit = useCallback((next) => {
    syncedRef.current = JSON.stringify(next)
    onCommitRef.current?.(next)
  }, [])

  const flush = useCallback(() => {
    clearTimeout(timerRef.current)
    if (!rootRef.current) return
    const next = domToRichText(rootRef.current)
    if (JSON.stringify(next) !== syncedRef.current) commit(next)
  }, [commit])

  useEffect(() => registerPendingEdit?.(flush), [flush, registerPendingEdit])
  useEffect(() => () => {
    clearTimeout(timerRef.current)
    globalThis.cancelAnimationFrame?.(frameRef.current)
    clearFormatTarget(rootRef)
  }, [])

  useLayoutEffect(() => {
    const root = rootRef.current
    const json = JSON.stringify(current)
    if (!root || json === syncedRef.current) return
    // Đang gõ dở (DOM khác lần đồng bộ) thì không ghi đè con trỏ của người dùng.
    if (focusedRef.current && syncedRef.current !== null && JSON.stringify(domToRichText(root)) !== syncedRef.current) return
    renderRichText(root, current)
    syncedRef.current = json
  }, [current])

  const liveOffsets = () => rootRef.current && selectionOffsets(rootRef.current)
  const selectedOffsets = () => {
    const live = liveOffsets()
    return live && live.start !== live.end ? live : selectionRef.current
  }

  const publishTarget = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const offsets = selectedOffsets()
    const source = domToRichText(root)
    const marks = offsets ? marksAtSelection(source, offsets) : {}
    const caret = offsets || liveOffsets()
    const align = caret && source.content.length ? source.content[selectedBlockRange(source, caret).startBlock]?.align || 'left' : 'left'
    setFormatTarget({
      owner: rootRef,
      kind: 'rich',
      element: root,
      marks,
      defaults: { font_size_pt: defaultFontSizePt },
      hasSelection: Boolean(offsets && offsets.start !== offsets.end),
      onMark: (name, markValue) => mark(name, markValue),
      onToggle: (name) => mark(name, true, true),
      onBullets: () => toggleBullets(),
      align,
      onAlign: (next) => alignBlocks(next),
      onLeave: () => { clearFormatTarget(rootRef); flush() },
    })
  // `mark`/`toggleBullets` chỉ đọc ref; tạo lại theo render là đủ.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultFontSizePt, flush])

  // Ghi nhớ vùng bôi đen (hoặc xoá khi chỉ còn con trỏ) và cập nhật thanh định dạng.
  const syncSelection = () => {
    const offsets = liveOffsets()
    if (!offsets) return
    selectionRef.current = offsets.start === offsets.end ? null : offsets
    publishTarget()
  }

  useEffect(() => {
    const onSelectionChange = () => {
      if (!focusedRef.current) return
      globalThis.cancelAnimationFrame?.(frameRef.current)
      frameRef.current = globalThis.requestAnimationFrame?.(syncSelection)
    }
    globalThis.document?.addEventListener('selectionchange', onSelectionChange)
    return () => globalThis.document?.removeEventListener('selectionchange', onSelectionChange)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishTarget])

  const applyFormat = (next, offsets) => {
    clearTimeout(timerRef.current)
    const root = rootRef.current
    renderRichText(root, next)
    commit(next)
    root.focus({ preventScroll: true })
    restoreSelectionOffsets(root, offsets)
    selectionRef.current = offsets.start === offsets.end ? null : offsets
    publishTarget()
  }

  function mark(name, markValue = true, toggle = false) {
    const offsets = selectedOffsets()
    if (!offsets || offsets.start === offsets.end) return
    const source = domToRichText(rootRef.current)
    const next = toggle
      ? toggleBooleanMarkInRange(source, offsets.start, offsets.end, name)
      : setMarkInRange(source, offsets.start, offsets.end, name, markValue)
    applyFormat(next, offsets)
  }

  // Căn lề áp cho mọi đoạn có trong vùng chọn (hoặc đoạn đang đặt con trỏ).
  function alignBlocks(align) {
    const offsets = selectedOffsets() || liveOffsets()
    if (!offsets) return
    const source = domToRichText(rootRef.current)
    if (!source.content.length) return
    const { startBlock, endBlock } = selectedBlockRange(source, offsets)
    applyFormat(setBlockAlign(source, startBlock, endBlock, align), offsets)
  }

  function toggleBullets() {
    const offsets = selectedOffsets() || liveOffsets()
    if (!offsets) return
    const source = domToRichText(rootRef.current)
    const { startBlock, endBlock } = selectedBlockRange(source, offsets)
    applyFormat(toggleBulletBlocks(source, startBlock, endBlock), offsets)
  }

  const schedule = () => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, 400)
  }

  const leave = () => {
    const check = () => {
      const root = rootRef.current
      const active = globalThis.document.activeElement
      if (!root || root.contains(active)) return
      const keepTarget = isFormatToolbarFocus(active)
      if (!keepTarget) {
        clearFormatTarget(rootRef)
        selectionRef.current = null
      }
      flush()
      // Bỏ các nút rỗng còn sót sau khi xoá để placeholder :empty hiện lại.
      if (!keepTarget) {
        renderRichText(root, domToRichText(root))
        syncedRef.current = JSON.stringify(domToRichText(root))
      }
    }
    if (globalThis.requestAnimationFrame) globalThis.requestAnimationFrame(check)
    else check()
  }

  return <div
    ref={rootRef}
    role="textbox"
    aria-multiline="true"
    aria-label={ariaLabel}
    aria-placeholder={placeholder}
    data-placeholder={placeholder}
    data-cv-field=""
    contentEditable
    suppressContentEditableWarning
    className={`cv-rich-text ${className}`}
    onFocus={() => { focusedRef.current = true; publishTarget() }}
    onBlur={() => { focusedRef.current = false; leave() }}
    onInput={schedule}
    onMouseUp={syncSelection}
    onKeyUp={syncSelection}
    onKeyDown={(event) => {
      const name = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && SHORTCUT_MARKS[event.key.toLowerCase()]
      if (!name) return
      event.preventDefault()
      mark(name, true, true)
    }}
    onPaste={(event) => { event.preventDefault(); globalThis.document.execCommand('insertText', false, event.clipboardData.getData('text/plain')) }}
  />
}
