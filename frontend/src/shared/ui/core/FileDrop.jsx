import { Upload } from 'lucide-react'
import { useId, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { useFieldControlProps } from './field-context'
import './media.css'

function accepts(file, accept) {
  if (!accept) return true
  const name = file.name.toLowerCase()
  return accept.split(',').map((item) => item.trim().toLowerCase()).some((rule) => (
    rule.startsWith('.') ? name.endsWith(rule) : rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule
  ))
}

/**
 * Vùng chọn/kéo thả tệp (thay Upload/Upload.Dragger). Chỉ lọc và trả tệp hợp lệ qua
 * `onFiles(files)`; tải lên và danh sách tệp do nơi dùng quản lý. Tệp sai định dạng hoặc quá
 * `maxSizeMb` báo qua `onReject(messages)`. `children` thay nội dung mặc định
 * (icon, tiêu đề, gợi ý). `filter={false}`: `accept` chỉ lọc hộp chọn tệp, mọi tệp được trả về để
 * nơi dùng tự kiểm tra và báo lỗi.
 */
export default function FileDrop({ onFiles, onReject, accept, multiple = false, maxSizeMb, title = m.ui_drop_files(), hint, compact = false, filter = true, className, disabled, id, children, ...props }) {
  const field = useFieldControlProps({ id, disabled, ...props })
  const autoId = useId()
  const inputId = field.id || `filedrop-${autoId}`
  const [dragging, setDragging] = useState(false)

  function take(list) {
    const files = Array.from(list || [])
    const rejected = []
    const valid = files.filter((file) => {
      if (filter && !accepts(file, accept)) {
        rejected.push(m.ui_file_type_invalid({ name: file.name }))
        return false
      }
      if (filter && maxSizeMb && file.size > maxSizeMb * 1024 * 1024) {
        rejected.push(m.ui_file_too_large({ name: file.name, size: maxSizeMb }))
        return false
      }
      return true
    })
    if (rejected.length) onReject?.(rejected)
    if (valid.length) onFiles?.(multiple ? valid : valid.slice(0, 1))
  }

  return (
    <label
      htmlFor={inputId}
      className={cx('ds-filedrop', compact && 'ds-filedrop--compact', className)}
      data-dragging={dragging || undefined}
      data-disabled={field.disabled || undefined}
      onDragOver={(event) => {
        if (field.disabled) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!field.disabled) take(event.dataTransfer.files)
      }}
    >
      {children ?? (
        <>
          <Upload aria-hidden />
          <span className="ds-filedrop__title">{title}</span>
          {hint && <span className="ds-filedrop__hint">{hint}</span>}
        </>
      )}
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={field.disabled}
        aria-describedby={field['aria-describedby']}
        className="ds-filedrop__input"
        onChange={(event) => {
          take(event.target.files)
          event.target.value = ''
        }}
      />
    </label>
  )
}
