import { ImageIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import './feedback.css'

/** Khối chờ tải có kích thước cố định (ảnh, ô số liệu). */
export default function Skeleton({ width = '100%', height = 16, radius, className, style }) {
  return (
    <span
      aria-hidden
      className={cx('ds-skeleton', className)}
      style={{ width, height, borderRadius: radius, ...style }}
    />
  )
}

/** Vài dòng chờ tải: dòng đầu là tiêu đề, dòng cuối ngắn hơn; `avatar` thêm ô tròn bên trái. */
export function SkeletonText({ lines = 3, avatar = false, className, label = m.ui_loading() }) {
  const text = (
    <div className="ds-skeleton-text">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index === 0 ? '45%' : index === lines - 1 ? '70%' : '100%'} />
      ))}
    </div>
  )
  return (
    <div role="status" aria-label={label} className={cx(avatar ? 'ds-skeleton-row' : 'ds-skeleton-block', className)}>
      {avatar && <Skeleton width={36} height={36} radius={999} />}
      {text}
    </div>
  )
}

/**
 * Khung chờ tải dạng tiêu đề + đoạn (+ avatar), cùng bố cục mặc định của Skeleton antd mà cổng
 * ứng viên đang dùng: dòng 16px cách 16px, dòng cuối 61%. `title` true/false hoặc độ rộng;
 * `rows` số dòng đoạn; `widths` độ rộng từng dòng (chuỗi hoặc mảng); `avatar` true hoặc
 * `{ size, shape }`.
 */
export function SkeletonBlock({ title = true, rows, widths, avatar = false, className, label = m.ui_loading() }) {
  const hasParagraph = rows !== 0
  const lineCount = rows ?? (avatar && title ? 2 : title ? 3 : 2)
  const titleWidth = typeof title === 'string' ? title : avatar ? '50%' : hasParagraph ? '38%' : '100%'
  const defaultLast = !avatar || !title ? '61%' : undefined
  const widthOf = (index) => {
    if (Array.isArray(widths)) return widths[index]
    if (widths !== undefined) return index === lineCount - 1 ? widths : undefined
    return index === lineCount - 1 && lineCount > 2 ? defaultLast : undefined
  }
  const avatarProps = avatar === true ? {} : avatar || null
  const avatarSize = avatarProps?.size ?? 40
  return (
    <div role="status" aria-label={label} className={cx('ds-skb', avatar && 'ds-skb--avatar', className)}>
      {avatarProps && (
        <Skeleton width={avatarSize} height={avatarSize} radius={avatarProps.shape === 'square' ? 6 : 999} className="ds-skb__avatar" />
      )}
      <div className="ds-skb__section">
        {title && <Skeleton className="ds-skb__title" width={titleWidth} height={16} />}
        {hasParagraph && (
          <div className="ds-skb__rows">
            {Array.from({ length: lineCount }, (_, index) => <Skeleton key={index} width={widthOf(index) ?? '100%'} height={16} />)}
          </div>
        )}
      </div>
    </div>
  )
}

/** Ô ảnh chờ tải (khung xám có icon ảnh ở giữa); kích thước đặt bằng className. */
export function SkeletonImage({ className }) {
  return (
    <span aria-hidden className={cx('ds-skeleton ds-skeleton--image', className)}>
      <ImageIcon />
    </span>
  )
}
