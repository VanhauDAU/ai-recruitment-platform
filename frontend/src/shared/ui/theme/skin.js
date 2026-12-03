/** Skin của cổng hiện tại (đặt trên <html> bởi app/router/PortalSkin). */
export function currentSkin() {
  return typeof document === 'undefined' ? undefined : document.documentElement.dataset.skin
}
