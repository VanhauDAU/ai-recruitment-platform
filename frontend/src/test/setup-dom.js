// Phần setup chỉ dành cho file chạy jsdom (mặc định). File test thuần logic
// khai báo `// @vitest-environment node` thì không nạp phần này.
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

Object.defineProperty(window, 'localStorage', { configurable: true, value: globalThis.localStorage })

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

HTMLCanvasElement.prototype.getContext = () => null

afterEach(() => {
  cleanup()
})
