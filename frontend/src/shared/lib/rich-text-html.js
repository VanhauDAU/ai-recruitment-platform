const ENCODED_RICH_TEXT_TAG = /&(?:amp;)*(?:lt);\/?[a-z][^&]*&(?:amp;)*(?:gt);/i

export function normalizeRichTextHtml(value) {
  if (typeof value !== 'string' || !ENCODED_RICH_TEXT_TAG.test(value)) return value || ''

  let normalized = value
  for (let index = 0; index < 3 && ENCODED_RICH_TEXT_TAG.test(normalized); index += 1) {
    normalized = normalized
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
  }
  return normalized
}
