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

export default function InlineText({ value = '', placeholder, ariaLabel, className = '', onCommit, registerPendingEdit, marks, onMarksChange }) {
  const rootRef = useRef(null)
  const timerRef = useRef(null)
  const composingRef = useRef(false)
  const focusedRef = useRef(false)
  const syncedRef = useRef(value)
  const valueRef = useRef(value)
  const echoRef = useRef(false)
  const onCommitRef = useRef(onCommit)
  const marksRef = useRef(marks || {})
  const onMarksChangeRef = useRef(onMarksChange)
  useLayoutEffect(() => {
    onCommitRef.current = onCommit
    marksRef.current = marks || {}
    onMarksChangeRef.current = onMarksChange
  })

  const flush = useCallback(() => {
    clearTimeout(timerRef.current)
    const element = rootRef.current
    if (!element) return
    const next = (element.textContent || '').trimEnd()
    if (next === syncedRef.current) return false
    syncedRef.current = next
    echoRef.current = true
    onCommitRef.current?.(next)
    return true
  }, [])

  const writeDom = useCallback((text) => {
    const element = rootRef.current
    syncedRef.current = text
    if (!element || element.textContent === text) return
    element.textContent = text
    if (globalThis.document.activeElement !== element) return
    const selection = globalThis.getSelection?.()
    selection?.selectAllChildren(element)
    selection?.collapseToEnd()
  }, [])

  useEffect(() => registerPendingEdit?.(flush), [flush, registerPendingEdit])
  useEffect(() => () => {
    clearTimeout(timerRef.current)
    clearFormatTarget(rootRef)
  }, [])

  useLayoutEffect(() => {
    valueRef.current = value
    const element = rootRef.current
    if (!element) return
    // Đang gõ: giá trị vọng lại từ chính lần commit đã bị trim/chuẩn hóa (dấu cách cuối, https://…).
    // Ghi đè DOM lúc này đưa con trỏ về đầu ô, nên chỉ đồng bộ khi rời ô.
    if (focusedRef.current && (echoRef.current || composingRef.current || (element.textContent || '').trimEnd() !== syncedRef.current)) return
    writeDom(value)
  }, [value, writeDom])
  useLayoutEffect(() => { echoRef.current = false })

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
      onAlign: (align) => apply({ align: align === 'left' ? null : align }),
      onLeave: () => { clearFormatTarget(rootRef); flush() },
    })
  }, [flush, toggleMark])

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
      if (!flush()) writeDom(valueRef.current)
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
