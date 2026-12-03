import { ImageIcon, LinkIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, FileDrop, Input, Lightbox } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const ACCEPT = 'image/jpeg,image/png,image/webp'

function ThumbnailLinkInput({ disabled, loading, onImport }) {
  const [url, setUrl] = useState('')
  const submit = async () => {
    const link = url.trim()
    if (!link || loading) return
    try {
      await onImport(link)
      setUrl('')
    } catch {
      // Lỗi đã được báo ở editor; giữ lại đường dẫn để sửa.
    }
  }
  return (
    <div className="flex gap-2">
      <Input
        type="url"
        className="flex-1"
        prefix={<LinkIcon aria-hidden />}
        aria-label={m.admin_blog_thumbnail_link_label()}
        placeholder={m.admin_blog_thumbnail_link_placeholder()}
        disabled={disabled}
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          submit()
        }}
      />
      <Button disabled={disabled || !url.trim()} loading={loading} onClick={submit}>{m.admin_blog_thumbnail_link_submit()}</Button>
    </div>
  )
}

/** Ảnh đại diện 16:9: xem phóng to, tải tệp lên hoặc lấy từ link ảnh. */
export default function BlogThumbnailPanel({ url, title, disabled, importing, onUpload, onImport }) {
  const [zoomed, setZoomed] = useState(null)
  const alt = `Ảnh đại diện ${title || 'bài viết'}`
  return (
    <Panel title="Ảnh đại diện">
      <div className="flex flex-col gap-3">
        {url ? (
          <button type="button" className="overflow-hidden rounded-lg" aria-label={m.admin_blog_thumbnail_zoom()} onClick={() => setZoomed(0)}>
            <img src={url} alt={alt} className="aspect-video w-full object-cover" />
          </button>
        ) : (
          <div className="grid aspect-video place-items-center rounded-lg border border-dashed border-line-strong bg-subtle px-4 text-center text-sm text-fg-subtle">
            <span><ImageIcon aria-hidden className="mx-auto mb-1 size-6" />Ảnh ngang tỷ lệ 16:9<br />khuyến nghị tối thiểu 1200×675 px</span>
          </div>
        )}
        <FileDrop
          compact
          accept={ACCEPT}
          disabled={disabled}
          onFiles={([file]) => onUpload(file)}
          title={url ? 'Thay ảnh đại diện' : 'Tải ảnh đại diện'}
          onReject={(messages) => message.error(messages.join(' '))}
        />
        <ThumbnailLinkInput disabled={disabled} loading={importing} onImport={onImport} />
      </div>
      <Lightbox images={url ? [{ src: url, alt }] : []} index={zoomed} onClose={() => setZoomed(null)} />
    </Panel>
  )
}
