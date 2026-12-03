import { DownloadIcon, PrinterIcon, RefreshCwIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { downloadCsv } from '@/shared/lib/admin-csv'
import { cx } from '@/shared/lib/cx'
import { printTable } from '@/shared/lib/print-table'
import { IconButton } from '@/shared/ui/core'

/**
 * Nút dữ liệu ở cuối Toolbar của danh sách: tải lại, xuất CSV và in các dòng đang hiện. CSV và
 * bản in dùng chung `columns` (`[{ key, label }]` hoặc `[{ label, value: (row) => … }]`): chỉ
 * đưa thông tin người đọc cần, giá trị là chữ thuần (ngày ISO được định dạng sẵn). Bản in là
 * tài liệu riêng; cả hai mở đầu bằng nhận diện ProCV, tiêu đề (`title`, mặc định tên trang),
 * thời điểm và số dòng.
 * `exportLabel` nói rõ phạm vi (vd. "Xuất 20 tin của trang 2"); trang đã có nút xuất từ máy chủ
 * đặt `allowExport={false}` nhưng vẫn truyền `rows`/`columns` để in.
 */
export default function DataActions({
  rows = [],
  columns = [],
  filename = 'du-lieu',
  title,
  exportLabel = m.ui_data_export_page(),
  onRefresh,
  refreshing = false,
  allowExport = true,
  allowPrint = true,
}) {
  const hasData = rows.length > 0 && columns.length > 0
  return (
    <div className="flex items-center gap-1">
      {onRefresh && (
        <IconButton label={m.ui_data_refresh()} disabled={refreshing} aria-busy={refreshing || undefined} onClick={onRefresh}>
          <RefreshCwIcon aria-hidden className={cx(refreshing && 'ds-spin')} />
        </IconButton>
      )}
      {allowExport && (
        <IconButton
          label={hasData ? exportLabel : m.ui_data_export_empty()}
          disabled={!hasData}
          onClick={() => downloadCsv({ rows, columns, filename, title })}
        >
          <DownloadIcon aria-hidden />
        </IconButton>
      )}
      {allowPrint && (
        <IconButton
          label={hasData ? m.ui_data_print() : m.ui_data_print_empty()}
          disabled={!hasData}
          onClick={() => printTable({ title, rows, columns })}
        >
          <PrinterIcon aria-hidden />
        </IconButton>
      )}
    </div>
  )
}
