import { ExternalLinkIcon } from 'lucide-react'
import { Link } from 'react-router'
import { blogPostPath } from '@/entities/content/blog'
import { m } from '@/shared/config/i18n'
import { TextLink } from '@/shared/ui/core'
import { PUBLIC_EDITORIAL_STATES, editPath } from '../model/post-status'

/** URL public: chỉ mở được (tab mới) khi bài đang hiển thị cho ứng viên. */
function PublicPostUrl({ post }) {
  const path = blogPostPath(post.slug)
  if (!PUBLIC_EDITORIAL_STATES.has(post.editorial_state)) {
    return <span className="block truncate text-xs text-fg-faint" title={m.admin_blog_public_url_unpublished()}>{path}</span>
  }
  return (
    <a
      href={path}
      target="_blank"
      rel="noreferrer"
      className="flex w-fit max-w-full items-center gap-1 text-xs text-fg-subtle hover:text-brand-strong hover:underline"
      aria-label={`Mở URL ${path} ở trang public`}
    >
      <span className="truncate">{path}</span>
      <ExternalLinkIcon aria-hidden className="size-3 shrink-0" />
    </a>
  )
}

export default function PostCell({ post }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Link to={editPath(post)} tabIndex={-1} aria-hidden className="shrink-0">
        {post.thumbnail_url
          ? <img src={post.thumbnail_url} alt="" className="h-12 w-20 rounded-md object-cover" />
          : <span className="grid h-12 w-20 place-items-center rounded-md bg-subtle text-lg font-semibold text-fg-faint">{post.title?.[0]}</span>}
      </Link>
      <div className="min-w-0">
        <TextLink to={editPath(post)} quiet className="line-clamp-2 font-medium" aria-label={`Mở bài “${post.title}” trong trang admin`}>
          {post.title}
        </TextLink>
        <PublicPostUrl post={post} />
      </div>
    </div>
  )
}
