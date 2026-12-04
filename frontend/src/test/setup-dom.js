// Phần setup chỉ dành cho file chạy jsdom (mặc định). File test thuần logic
// khai báo `// @vitest-environment node` thì không nạp phần này.
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

Object.defineProperty(window, 'localStorage', { configurable: true, value: globalThis.localStorage })

// jsdom không có matchMedia/ResizeObserver — Base UI (định vị popup) và use-media-query cần chúng.
if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return false },
  })
}
if (typeof globalThis.ResizeObserver !== 'function') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// jsdom does not implement pseudo-element styles and warns when asked for them,
// so the unsupported second argument is ignored. It also has no layout: unset
// padding/border widths come back non-numeric, so report them as `0px` for code
// that measures box sizes.
const getComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = (element) => {
  const styles = getComputedStyle(element)
  const getPropertyValue = styles.getPropertyValue.bind(styles)
  styles.getPropertyValue = (property) => {
    const value = getPropertyValue(property)
    if (
      /^(padding-(top|bottom)|border-(top|bottom)-width)$/.test(property)
      && !Number.isFinite(Number.parseFloat(value))
    ) {
      return '0px'
    }
    return value
  }
  return styles
}

// jsdom also logs on every canvas context request before returning null.
// Returning that same unsupported value directly keeps canvas fallbacks
// testable without flooding CI output.
HTMLCanvasElement.prototype.getContext = () => null

afterEach(() => {
  cleanup()
})
