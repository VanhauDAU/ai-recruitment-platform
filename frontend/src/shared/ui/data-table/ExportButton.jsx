import { FileSpreadsheetIcon, PrinterIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/core'
import './export-button.css'

const ICONS = { excel: <FileSpreadsheetIcon aria-hidden />, print: <PrinterIcon aria-hidden /> }

export default function ExportButton({ tone = 'excel', className, children, ...props }) {
  return (
    <Button icon={ICONS[tone]} className={cx('ds-export-btn', `ds-export-btn--${tone}`, className)} {...props}>
      {children && <span className="ds-export-btn__label">{children}</span>}
    </Button>
  )
}
