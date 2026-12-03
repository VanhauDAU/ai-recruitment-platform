import { useMemo } from 'react'
import { normalizeRichTextHtml } from '@/shared/lib/rich-text-html'
import RichContent from '@/shared/ui/rich-text/RichContent'

/** Nội dung soạn thảo của NTD (đã chuẩn hóa + làm sạch); trống thì ghi rõ "Chưa cung cấp". */
export default function AdminJobRichText({ html }) {
  const normalized = useMemo(() => normalizeRichTextHtml(html || ''), [html])
  if (!normalized) return <p className="m-0 text-sm italic text-fg-subtle">Chưa cung cấp</p>
  return <RichContent html={normalized} className="wrap-anywhere" />
}
