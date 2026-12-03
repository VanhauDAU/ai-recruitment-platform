import { useSyncExternalStore } from 'react'

export const SHORTCUT_MARKS = Object.freeze({ b: 'bold', i: 'italic', u: 'underline' })

// Ô chữ đang được sửa đăng ký "đích định dạng" để thanh định dạng cố định ở đầu
// canvas điều khiển nó. Thanh không nổi trên CV nên không che chữ và không bị kẹt
// chỗ cũ khi mục di chuyển. Mỗi trang chỉ có một editor nên dùng store mô-đun.
let target = null
let toolbarElement = null
const holders = new Set()
const listeners = new Set()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setFormatTarget(next) {
  target = next
  emit()
}

export function clearFormatTarget(owner) {
  if (target?.owner !== owner) return
  target = null
  emit()
}

export function getFormatTarget() {
  return target
}

export function useFormatTarget() {
  return useSyncExternalStore(subscribe, getFormatTarget, getFormatTarget)
}

export function registerFormatToolbar(element) {
  toolbarElement = element
}

// Menu chọn font / hộp chọn màu mở ra ngoài thanh (portal, hộp thoại hệ điều hành):
// giữ đích trong lúc đó để ô chữ mất focus không đóng thanh. Mỗi nơi giữ có khóa
// riêng nên gọi giữ/thả lặp lại cũng không lệch số đếm.
export function holdFormatTarget(owner, active) {
  if (active) holders.add(owner)
  else holders.delete(owner)
}

export function isFormatToolbarFocus(element) {
  return holders.size > 0 || Boolean(element && toolbarElement?.contains(element))
}
