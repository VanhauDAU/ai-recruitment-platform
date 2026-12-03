import { CircleAlertIcon, CircleCheckIcon, EyeIcon, LoaderCircleIcon, PencilIcon, SendIcon } from 'lucide-react'
import { Button } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'

const SAVE_STATE_COPY = {
  dirty: { Icon: PencilIcon, label: 'Có thay đổi chưa lưu', className: 'text-warning' },
  error: { Icon: CircleAlertIcon, label: 'Lưu thất bại', className: 'text-danger' },
  saved: { Icon: CircleCheckIcon, label: 'Đã lưu', className: 'text-success' },
  saving: { Icon: LoaderCircleIcon, label: 'Đang lưu…', className: 'text-fg-muted [&_svg]:animate-spin' },
}

function SaveStatus({ isNew, saveState }) {
  if (isNew) return 'Chưa tạo bản nháp'
  const { Icon, label, className } = SAVE_STATE_COPY[saveState] || SAVE_STATE_COPY.saved
  return <span className={`inline-flex items-center gap-1.5 ${className}`}><Icon aria-hidden className="size-4" />{label}</span>
}

/** Thanh dính đáy trang biên tập: trạng thái tự lưu, xem trước, lưu ngay / tạo bản nháp, xuất bản. */
export default function BlogEditorActions({ allowedActions, canEdit, creating, isNew, onCreate, onPreview, onPublish, onSave, saveState, saving }) {
  return (
    <StickyActions status={(isNew || canEdit) && <SaveStatus isNew={isNew} saveState={saveState} />}>
      <Button icon={<EyeIcon aria-hidden />} onClick={onPreview}>Xem trước</Button>
      {!isNew && canEdit && <Button loading={saving} onClick={onSave}>Lưu ngay</Button>}
      {isNew && <Button variant="primary" loading={creating} onClick={onCreate}>Tạo bản nháp</Button>}
      {allowedActions.includes('publish') && <Button variant="primary" icon={<SendIcon aria-hidden />} onClick={onPublish}>Xuất bản</Button>}
    </StickyActions>
  )
}
