let activeConversation = null

export function setActiveConversation(publicId) {
  activeConversation = publicId || null
  return () => {
    if (activeConversation === publicId) activeConversation = null
  }
}

export function isConversationInView(publicId) {
  return Boolean(publicId)
    && activeConversation === publicId
    && (typeof document === 'undefined' || document.visibilityState === 'visible')
}
