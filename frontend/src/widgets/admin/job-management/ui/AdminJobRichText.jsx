import { useMemo } from 'react'
import { normalizeRichTextHtml } from '@/shared/lib/rich-text-html'
import RichContent from '@/shared/ui/rich-text/RichContent'

export default function AdminJobRichText({ html }) {
  const normalized = useMemo(() => normalizeRichTextHtml(html || ''), [html])
  if (!normalized) return <p className="m-0 text-sm italic text-fg-subtle">Chưa cung cấp</p>
  return <RichContent html={normalized} className="wrap-anywhere" />
}
