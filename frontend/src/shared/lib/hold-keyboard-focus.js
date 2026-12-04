export function holdKeyboardFocus(timeoutMs = 3000) {
  const input = document.createElement('input')
  input.setAttribute('aria-hidden', 'true')
  input.tabIndex = -1
  input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;pointer-events:none'
  const remove = () => input.remove()
  input.addEventListener('blur', remove, { once: true })
  document.body.appendChild(input)
  input.focus({ preventScroll: true })
  window.setTimeout(remove, timeoutMs)
}
