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

/** Vài dòng chờ tải: dòng đầu là tiêu đề, dòng cuối ngắn hơn. */
export function SkeletonText({ lines = 3, className, label = m.ui_loading() }) {
  return (
    <div role="status" aria-label={label} className={cx('ds-skeleton-text', className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index === 0 ? '45%' : index === lines - 1 ? '70%' : '100%'} />
      ))}
    </div>
  )
}
