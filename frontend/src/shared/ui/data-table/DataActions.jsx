import { RefreshCwIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { printTable } from '@/shared/lib/print-table'
import { downloadTableXlsx } from '@/shared/lib/table-export'
import { toast } from '@/shared/lib/toast'
import { IconButton } from '@/shared/ui/core'
import ExportButton from './ExportButton'

/**
 * Nút dữ liệu ở cuối Toolbar của danh sách: tải lại, xuất Excel và in các dòng đang hiện (đã theo
 * bộ lọc, sắp xếp và trang hiện tại). Excel và bản in dùng chung `columns` (`[{ key, label, kind? }]`
 * hoặc `[{ label, value: (row) => … }]`): chỉ đưa thông tin người đọc cần. Tệp Excel do máy chủ dựng
 * (logo, đơn vị, người xuất, thời điểm, bảng định dạng, thiết lập in A4); bản in là tài liệu riêng.
 * `exportLabel` nói rõ phạm vi (vd. "Xuất Excel 20 tin của trang 2"); trang đã có nút xuất từ máy
 * chủ đặt `allowExport={false}` nhưng vẫn truyền `rows`/`columns` để in.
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
  const [exporting, setExporting] = useState(false)
  const exportXlsx = async () => {
    setExporting(true)
    try {
      await downloadTableXlsx({ rows, columns, filename, title, scope: m.ui_data_export_scope({ count: rows.length }) })
    } catch {
      toast.error(m.ui_data_export_failed())
    } finally {
      setExporting(false)
    }
  }
  return (
    <div className="flex items-center gap-1.5">
      {onRefresh && (
        <IconButton label={m.ui_data_refresh()} disabled={refreshing} aria-busy={refreshing || undefined} onClick={onRefresh}>
          <RefreshCwIcon aria-hidden className={cx(refreshing && 'ds-spin')} />
        </IconButton>
      )}
      {allowExport && (
        <ExportButton
          tone="excel"
          title={hasData ? exportLabel : m.ui_data_export_empty()}
          aria-label={hasData ? exportLabel : m.ui_data_export_empty()}
          disabled={!hasData}
          loading={exporting}
          onClick={exportXlsx}
        >
          Excel
        </ExportButton>
      )}
      {allowPrint && (
        <ExportButton
          tone="print"
          title={hasData ? m.ui_data_print() : m.ui_data_print_empty()}
          aria-label={hasData ? m.ui_data_print() : m.ui_data_print_empty()}
          disabled={!hasData}
          onClick={() => printTable({ title, rows, columns })}
        >
          {m.ui_data_print_short()}
        </ExportButton>
      )}
    </div>
  )
}
