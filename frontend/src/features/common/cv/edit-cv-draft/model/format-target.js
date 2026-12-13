import { useSyncExternalStore } from 'react'

export const SHORTCUT_MARKS = Object.freeze({ b: 'bold', i: 'italic', u: 'underline' })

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

export function holdFormatTarget(owner, active) {
  if (active) holders.add(owner)
  else holders.delete(owner)
}

export function isFormatToolbarFocus(element) {
  return holders.size > 0 || Boolean(element && toolbarElement?.contains(element))
}

const hasTarget = () => target !== null

export function useHasFormatTarget() {
  return useSyncExternalStore(subscribe, hasTarget, hasTarget)
}
