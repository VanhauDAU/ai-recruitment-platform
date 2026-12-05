export function currentSkin() {
  return typeof document === 'undefined' ? undefined : document.documentElement.dataset.skin
}
