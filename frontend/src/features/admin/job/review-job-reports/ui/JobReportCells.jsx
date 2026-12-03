import { CheckIcon, Undo2Icon, XIcon } from 'lucide-react'
import { formatDateTime } from '@/shared/lib/date-time'
import { DescriptionList, IconButton } from '@/shared/ui/core'

/** Nút kết luận theo trạng thái báo cáo: chờ xử lý thì xác nhận/bác, đã xác nhận thì gỡ. */
export function ReportActions({ report, onDecide, busy }) {
  if (report.status === 'pending') {
    return (
      <div className="flex justify-end gap-1">
        <IconButton size="sm" variant="primary" danger label="Xác nhận vi phạm" disabled={busy} onClick={() => onDecide(report, 'uphold')}>
          <CheckIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" label="Bác bỏ báo cáo" disabled={busy} onClick={() => onDecide(report, 'dismiss')}>
          <XIcon aria-hidden />
        </IconButton>
      </div>
    )
  }
  if (report.status === 'upheld') {
    return (
      <IconButton size="sm" label="Gỡ kết luận" disabled={busy} onClick={() => onDecide(report, 'reverse')}>
        <Undo2Icon aria-hidden />
      </IconButton>
    )
  }
  return '—'
}

/** Dòng mở rộng: kết luận gần nhất của báo cáo. */
export function ReportResolution({ report }) {
  return (
    <DescriptionList
      columns={2}
      emptyValue="—"
      items={[
        { key: 'resolution_note', label: 'Ghi chú kết luận gần nhất', value: report.resolution_note },
        { key: 'resolved_by', label: 'Người xử lý gần nhất', value: report.resolved_by_email },
        { key: 'resolved_at', label: 'Thời điểm xử lý', value: formatDateTime(report.resolved_at) },
        { key: 'history', label: 'Số lần quyết định', value: report.resolution_history?.length || 0 },
      ]}
    />
  )
}
