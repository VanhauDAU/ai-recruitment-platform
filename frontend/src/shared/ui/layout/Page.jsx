import { cx } from '@/shared/lib/cx'
import './layout.css'

export default function Page({ width = 'default', className, children }) {
  return <div className={cx('ds-page', width !== 'default' && `ds-page--${width}`, className)}>{children}</div>
}
