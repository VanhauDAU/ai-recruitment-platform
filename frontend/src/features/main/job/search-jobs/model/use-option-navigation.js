import { useEffect, useRef } from 'react'

const OPTION_SELECTOR = '[data-search-option]'

/**
 * Phím ↑/↓ duyệt mọi lựa chọn trong popup (theo thứ tự DOM), Enter chọn, Esc đóng.
 * Gắn ở pha capture của khung ô tìm kiếm nên Enter khi đang chọn một mục không
 * chạy tiếp handler "tìm kiếm" của ô nhập.
 */
export default function useOptionNavigation({ anchorRef, listRef, isOpen, onClose, resetKey }) {
  const activeRef = useRef(-1)

  useEffect(() => {
    activeRef.current = -1
    listRef.current?.querySelector('[data-active="true"]')?.removeAttribute('data-active')
  }, [listRef, resetKey])

  useEffect(() => {
    const anchor = anchorRef?.current
    if (!isOpen || !anchor) return undefined

    function setActive(input, options, index) {
      options[activeRef.current]?.removeAttribute('data-active')
      activeRef.current = index
      const option = options[index]
      if (!option) {
        input.removeAttribute('aria-activedescendant')
        return
      }
      option.setAttribute('data-active', 'true')
      option.scrollIntoView?.({ block: 'nearest' })
      input.setAttribute('aria-activedescendant', option.id)
    }

    function handleKeyDown(event) {
      const input = event.target
      if (input.tagName !== 'INPUT') return
      const options = Array.from(listRef.current?.querySelectorAll(OPTION_SELECTOR) || [])
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        const next = activeRef.current + step
        setActive(input, options, next < -1 ? options.length - 1 : next >= options.length ? -1 : next)
      } else if (event.key === 'Enter' && options[activeRef.current]) {
        event.preventDefault()
        event.stopPropagation()
        options[activeRef.current].click()
      }
    }

    anchor.addEventListener('keydown', handleKeyDown, true)
    return () => anchor.removeEventListener('keydown', handleKeyDown, true)
  }, [anchorRef, isOpen, listRef, onClose])
}
