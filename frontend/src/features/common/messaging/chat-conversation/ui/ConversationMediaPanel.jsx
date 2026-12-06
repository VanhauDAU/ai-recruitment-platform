import { DownloadIcon, ExternalLinkIcon, FileTextIcon, ImageIcon, Link2Icon, PaperclipIcon } from 'lucide-react'
import { useState } from 'react'
import { useConversationMedia } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { Button, Lightbox, SkeletonText, Tabs } from '@/shared/ui/core'
import { downloadMessageFile, useMessageImageUrl } from '../model/use-message-file'

function formatSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ImageTile({ portal, conversationId, item, onOpen }) {
  const { ref, url, failed } = useMessageImageUrl(portal, conversationId, item)
  if (failed) {
    return (
      <div className="pc-media-tile pc-media-tile--empty" aria-label={m.connect_card_image_failed()}>
        <ImageIcon aria-hidden />
      </div>
    )
  }
  if (!url) return <div ref={ref} className="pc-media-tile pc-media-tile--loading" aria-hidden />
  return (
    <button
      type="button"
      className="pc-media-tile"
      onClick={() => onOpen(url, item.file?.name || m.connect_preview_image())}
      aria-label={item.file?.name || m.connect_preview_image()}
    >
      <img src={url} alt={item.file?.name || m.connect_preview_image()} loading="lazy" decoding="async" />
    </button>
  )
}

function ImagesTab({ portal, conversationId, enabled }) {
  const query = useConversationMedia(portal, conversationId, 'images', { enabled })
  const [preview, setPreview] = useState(null)

  if (query.isPending) return <SkeletonText lines={3} className="pc-context__skeleton" />
  if (!query.items.length) return <p className="pc-media-empty">{m.connect_media_empty_images()}</p>

  return (
    <div className="pc-media-pane">
      <div className="pc-media-grid">
        {query.items.map((item) => (
          <ImageTile
            key={item.public_id}
            portal={portal}
            conversationId={conversationId}
            item={item}
            onOpen={(src, alt) => setPreview({ src, alt })}
          />
        ))}
      </div>
      {query.hasNextPage && (
        <Button
          variant="link"
          size="sm"
          className="pc-media-more"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {m.connect_media_load_more()}
        </Button>
      )}
      <Lightbox
        images={preview ? [preview] : []}
        index={preview ? 0 : null}
        onClose={() => setPreview(null)}
      />
    </div>
  )
}

function FilesTab({ portal, conversationId, enabled }) {
  const query = useConversationMedia(portal, conversationId, 'files', { enabled })

  if (query.isPending) return <SkeletonText lines={3} className="pc-context__skeleton" />
  if (!query.items.length) return <p className="pc-media-empty">{m.connect_media_empty_files()}</p>

  return (
    <div className="pc-media-pane">
      <ul className="pc-media-list">
        {query.items.map((item) => {
          const isCv = item.kind === 'cv'
          const name = isCv ? (item.cv?.title || m.connect_preview_cv()) : (item.file?.name || m.connect_preview_file())
          const downloadName = isCv ? `${name}.pdf` : name
          const canDownload = isCv ? Boolean(item.cv?.has_file) : Boolean(item.file)
          const metaParts = [
            isCv ? (item.cv?.cv_type === 'builder' ? m.connect_card_cv_builder() : m.connect_card_cv_uploaded()) : formatSize(item.file?.size),
            formatDayMonthYear(item.created_at),
          ].filter(Boolean)
          return (
            <li key={item.public_id} className="pc-media-row">
              <span className="pc-media-row__icon" aria-hidden>
                {isCv ? <FileTextIcon /> : <PaperclipIcon />}
              </span>
              <span className="pc-media-row__text">
                <span className="pc-media-row__title" title={name}>{name}</span>
                <span className="pc-media-row__sub">{metaParts.join(' · ')}</span>
              </span>
              {canDownload && (
                <button
                  type="button"
                  className="pc-media-row__btn"
                  aria-label={m.connect_card_file_download({ name })}
                  onClick={() => downloadMessageFile(portal, conversationId, item, downloadName)}
                >
                  <DownloadIcon aria-hidden />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="link"
          size="sm"
          className="pc-media-more"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {m.connect_media_load_more()}
        </Button>
      )}
    </div>
  )
}

function LinksTab({ portal, conversationId, enabled }) {
  const query = useConversationMedia(portal, conversationId, 'links', { enabled })

  if (query.isPending) return <SkeletonText lines={3} className="pc-context__skeleton" />
  if (!query.items.length) return <p className="pc-media-empty">{m.connect_media_empty_links()}</p>

  return (
    <div className="pc-media-pane">
      <ul className="pc-media-list">
        {query.items.map((item, index) => (
          <li key={`${item.public_id}-${index}`}>
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="pc-media-row pc-media-row--link"
            >
              <span className="pc-media-row__icon" aria-hidden>
                <Link2Icon />
              </span>
              <span className="pc-media-row__text">
                <span className="pc-media-row__title">{item.host}</span>
                <span className="pc-media-row__sub">{item.url}</span>
              </span>
              <ExternalLinkIcon className="pc-media-row__ext" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="link"
          size="sm"
          className="pc-media-more"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {m.connect_media_load_more()}
        </Button>
      )}
    </div>
  )
}

export default function ConversationMediaPanel({ portal, conversationId, enabled = true }) {
  const [tab, setTab] = useState('images')
  if (!conversationId) return null

  const items = [
    {
      value: 'images',
      label: m.connect_media_tab_images(),
      content: <ImagesTab portal={portal} conversationId={conversationId} enabled={enabled && tab === 'images'} />,
    },
    {
      value: 'files',
      label: m.connect_media_tab_files(),
      content: <FilesTab portal={portal} conversationId={conversationId} enabled={enabled && tab === 'files'} />,
    },
    {
      value: 'links',
      label: m.connect_media_tab_links(),
      content: <LinksTab portal={portal} conversationId={conversationId} enabled={enabled && tab === 'links'} />,
    },
  ]

  return (
    <section className="pc-media" aria-label={m.connect_media_title()}>
      <Tabs
        value={tab}
        onChange={setTab}
        items={items}
        variant="line"
        ariaLabel={m.connect_media_title()}
        listClassName="pc-media__tabs"
        panelClassName="pc-media__panel"
      />
    </section>
  )
}
