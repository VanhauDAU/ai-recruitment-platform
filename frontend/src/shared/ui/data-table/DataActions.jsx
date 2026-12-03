import { DownloadIcon, PrinterIcon, RefreshCwIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { downloadCsv } from '@/shared/lib/admin-csv'
import { cx } from '@/shared/lib/cx'
import { IconButton } from '@/shared/ui/core'

/**
 * Nút dữ liệu ở cuối Toolbar của bảng: tải lại, xuất CSV các dòng đang hiện, in. `columns` của
 * CSV là `[{ key, label }]` hoặc `[{ label, value: (row) => … }]`; `exportLabel` nói rõ phạm vi
 * (vd. "Xuất 20 tin của trang 2"). Ẩn khi in (`data-print-hide`).
 */
export default function DataActions({
  rows = [],
  columns = [],
  filename = 'du-lieu',
  exportLabel = m.ui_data_export_page(),
  onRefresh,
  refreshing = false,
  allowExport = true,
  allowPrint = true,
}) {
  const canExport = rows.length > 0 && columns.length > 0
  return (
    <div className="flex items-center gap-1" data-print-hide="true">
      {onRefresh && (
        <IconButton label={m.ui_data_refresh()} disabled={refreshing} aria-busy={refreshing || undefined} onClick={onRefresh}>
          <RefreshCwIcon aria-hidden className={cx(refreshing && 'ds-spin')} />
        </IconButton>
      )}
      {allowExport && (
        <IconButton
          label={canExport ? exportLabel : m.ui_data_export_empty()}
          disabled={!canExport}
          onClick={() => downloadCsv({ rows, columns, filename })}
        >
          <DownloadIcon aria-hidden />
        </IconButton>
      )}
      {allowPrint && (
        <IconButton label={m.ui_data_print()} onClick={() => window.print()}>
          <PrinterIcon aria-hidden />
        </IconButton>
      )}
    </div>
  )
}
