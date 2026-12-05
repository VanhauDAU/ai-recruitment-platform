import { RefreshCwIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { printTable } from '@/shared/lib/print-table'
import { playSoundEffect, preloadSoundEffect } from '@/shared/lib/sound-player'
import { downloadTableXlsx } from '@/shared/lib/table-export'
import { toast } from '@/shared/lib/toast'
import { IconButton } from '@/shared/ui/core'
import ExportButton from './ExportButton'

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
    preloadSoundEffect('exportDone')
    try {
      await downloadTableXlsx({ rows, columns, filename, title, scope: m.ui_data_export_scope({ count: rows.length }) })
      playSoundEffect('exportDone')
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
