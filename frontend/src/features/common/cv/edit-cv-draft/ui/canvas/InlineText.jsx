import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { getCvFontStack } from '@/entities/cv/cv'
import { SHORTCUT_MARKS, clearFormatTarget, isFormatToolbarFocus, setFormatTarget } from '../../model/format-target'

function markStyle(marks = {}) {
  return {
    color: marks.color,
    fontFamily: marks.font_family ? getCvFontStack(marks.font_family) : undefined,
    fontSize: marks.font_size_pt ? `${marks.font_size_pt}pt` : undefined,
    fontWeight: marks.bold ? 700 : undefined,
    fontStyle: marks.italic ? 'italic' : undefined,
    textDecoration: marks.underline ? 'underline' : undefined,
    textAlign: marks.align,
  }
}

// Ô chữ một dòng sửa tại chỗ trên CV. Không padding/viền/chiều cao tối thiểu để
// cao đúng như dòng chữ in; định dạng áp cho cả ô qua thanh định dạng cố định.
export default function InlineText({ value = '', placeholder, ariaLabel, className = '', onCommit, registerPendingEdit, marks, onMarksChange }) {
  const rootRef = useRef(null)
  const timerRef = useRef(null)
  const composingRef = useRef(false)
  const focusedRef = useRef(false)
  // Chữ trong DOM khớp với document ở lần đồng bộ gần nhất; khác đi nghĩa là người
  // dùng đang gõ dở (chưa commit) và không được ghi đè.
  const syncedRef = useRef(value)
  const onCommitRef = useRef(onCommit)
  const marksRef = useRef(marks || {})
  const onMarksChangeRef = useRef(onMarksChange)
  useLayoutEffect(() => {
    onCommitRef.current = onCommit
    marksRef.current = marks || {}
    onMarksChangeRef.current = onMarksChange
  })

  // `flush` ổn định: cha render lại (chọn mục, đo trang…) không huỷ lần lưu đang chờ.
  const flush = useCallback(() => {
    clearTimeout(timerRef.current)
    const element = rootRef.current
    if (!element) return
    const next = (element.textContent || '').trimEnd()
    if (next === syncedRef.current) return
    syncedRef.current = next
    onCommitRef.current?.(next)
  }, [])

  useEffect(() => registerPendingEdit?.(flush), [flush, registerPendingEdit])
  useEffect(() => () => {
    clearTimeout(timerRef.current)
    clearFormatTarget(rootRef)
  }, [])

  useLayoutEffect(() => {
    const element = rootRef.current
    if (!element) return
    // Đang gõ dở thì giữ nguyên; còn lại (kể cả hoàn tác lúc đang focus) ghi giá trị mới.
    if (focusedRef.current && (element.textContent || '').trimEnd() !== syncedRef.current) return
    if (element.textContent !== value) element.textContent = value
    syncedRef.current = value
  }, [value])

  const toggleMark = useCallback((name) => onMarksChangeRef.current?.({ ...marksRef.current, [name]: !marksRef.current[name] }), [])

  const publishTarget = useCallback(() => {
    if (!onMarksChangeRef.current) return
    const apply = (patch) => {
      onMarksChangeRef.current?.({ ...marksRef.current, ...patch })
      rootRef.current?.focus()
    }
    setFormatTarget({
      owner: rootRef,
      kind: 'inline',
      element: rootRef.current,
      marks: marksRef.current,
      onMark: (name, markValue) => apply({ [name]: markValue }),
      onToggle: (name) => { toggleMark(name); rootRef.current?.focus() },
      align: marksRef.current.align || 'left',
      // Trái là mặc định nên không lưu (null bị bỏ khi chuẩn hoá định dạng ô).
      onAlign: (align) => apply({ align: align === 'left' ? null : align }),
      onLeave: () => { clearFormatTarget(rootRef); flush() },
    })
  }, [flush, toggleMark])

  // Thanh định dạng hiển thị đúng định dạng mới sau khi áp.
  useEffect(() => {
    if (focusedRef.current) publishTarget()
  }, [marks, publishTarget])

  const schedule = () => {
    if (composingRef.current) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, 400)
  }

  const leave = () => {
    const check = () => {
      const active = globalThis.document.activeElement
      if (rootRef.current?.contains(active)) return
      if (!isFormatToolbarFocus(active)) clearFormatTarget(rootRef)
      flush()
    }
    if (globalThis.requestAnimationFrame) globalThis.requestAnimationFrame(check)
    else check()
  }

  return <span
    ref={rootRef}
    role="textbox"
    aria-label={ariaLabel}
    aria-placeholder={placeholder}
    contentEditable
    suppressContentEditableWarning
    data-cv-field=""
    data-placeholder={placeholder}
    style={markStyle(marks)}
    className={`cv-inline-text inline-block ${className}`}
    onFocus={() => {
      focusedRef.current = true
      publishTarget()
    }}
    onInput={schedule}
    onBlur={() => {
      focusedRef.current = false
      leave()
    }}
    onKeyDown={(event) => {
      // Ô một dòng: Enter kết thúc sửa thay vì chèn <br>/<div> bị làm phẳng âm thầm.
      if (event.key === 'Enter' && !composingRef.current && !event.nativeEvent.isComposing) {
        event.preventDefault()
        flush()
        return
      }
      const mark = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && SHORTCUT_MARKS[event.key.toLowerCase()]
      if (mark && onMarksChangeRef.current) {
        event.preventDefault()
        toggleMark(mark)
      }
    }}
    onCompositionStart={() => { composingRef.current = true }}
    onCompositionEnd={() => { composingRef.current = false; schedule() }}
    onPaste={(event) => {
      event.preventDefault()
      globalThis.document.execCommand('insertText', false, event.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' '))
    }}
  />
}
