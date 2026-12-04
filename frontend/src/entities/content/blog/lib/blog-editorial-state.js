export function blogStateTone(state) {
  if (state === 'published') return 'success'
  if (state === 'published_with_draft') return 'warning'
  if (state === 'archived') return 'danger'
  return 'info'
}
