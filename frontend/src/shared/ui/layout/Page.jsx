import { cx } from '@/shared/lib/cx'
import './layout.css'

/** Khung nội dung một trang trong workspace: canh giữa, độ rộng tối đa, khoảng cách đều. */
export default function Page({ width = 'default', className, children }) {
  return <div className={cx('ds-page', width !== 'default' && `ds-page--${width}`, className)}>{children}</div>
}
