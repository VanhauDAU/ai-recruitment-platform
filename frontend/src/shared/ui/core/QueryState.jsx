import { m } from '@/shared/config/i18n'
import Alert from './Alert'
import Button from './Button'
import EmptyState from './EmptyState'
import LoadingState from './LoadingState'
import { SkeletonText } from './Skeleton'

/**
 * Ba trạng thái của một truy vấn react-query trước khi có dữ liệu: đang tải (`skeleton`, chờ
 * quá 600 ms thì thay bằng linh vật đang tải),
 * lỗi kèm nút thử lại, trống (`empty`). Có dữ liệu thì render `children` (hàm nhận
 * `query.data` hoặc node). `isEmpty(data)` mặc định coi mảng rỗng/`results` rỗng là trống.
 * Đang tải lại với dữ liệu cũ vẫn hiện dữ liệu cũ.
 */
export default function QueryState({
  query,
  skeleton = <SkeletonText lines={4} />,
  empty = <EmptyState title={m.ui_empty()} compact />,
  errorTitle = m.ui_load_failed(),
  isEmpty = defaultIsEmpty,
  children,
}) {
  if (query.isPending && query.data === undefined) return <LoadingState fallback={skeleton} delay={600} />
  if (query.isError && query.data === undefined) {
    return (
      <Alert
        tone="danger"
        title={errorTitle}
        action={<Button size="sm" onClick={() => query.refetch()}>{m.ui_retry()}</Button>}
      />
    )
  }
  if (isEmpty(query.data)) return empty
  return typeof children === 'function' ? children(query.data) : children
}

function defaultIsEmpty(data) {
  if (data === null || data === undefined) return true
  if (Array.isArray(data)) return data.length === 0
  if (Array.isArray(data.results)) return data.results.length === 0
  // Object rỗng (API trả `{}`) là không có dữ liệu, không để children đọc `results` undefined.
  return typeof data === 'object' && Object.keys(data).length === 0
}
