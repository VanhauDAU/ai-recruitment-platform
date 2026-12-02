import { EyeIcon, FileTextIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getUploadStatePresentation } from '@/shared/api/upload-session'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, FileDrop } from '@/shared/ui/core'

const MAX_FILE_SIZE_MB = 5
const fileKey = (file, index) => `${file.name}-${file.lastModified || 0}-${index}`
const isWordFile = (file) => (file.type || '').includes('wordprocessingml') || /\.docx$/i.test(file.name)

function SelectedFile({ file, disabled, onPreview, onRemove }) {
  const [thumbnail, setThumbnail] = useState('')
  const isImage = (file.type || '').startsWith('image/')

  useEffect(() => {
    if (!isImage || typeof URL.createObjectURL !== 'function' || !(file instanceof Blob)) return undefined
    const url = URL.createObjectURL(file)
    setThumbnail(url)
    return () => URL.revokeObjectURL(url)
  }, [isImage, file])

  return (
    <li className="min-w-0 rounded-lg border border-line bg-surface p-2">
      <button
        type="button"
        aria-label={m.employer_account_upload_preview_file_aria({ fileName: file.name })}
        disabled={disabled}
        onClick={onPreview}
        className="group block w-full cursor-pointer rounded text-left disabled:cursor-wait disabled:opacity-60"
      >
        <span className="flex h-28 items-center justify-center overflow-hidden rounded bg-subtle text-4xl text-fg-faint">
          {isImage && thumbnail
              ? <img src={thumbnail} alt={m.employer_account_upload_preview_alt({ fileName: file.name })} className="h-full w-full object-contain" />
            : <FileTextIcon aria-hidden />}
        </span>
        <span className="mt-2 flex min-w-0 items-center gap-1 text-xs text-fg-muted group-hover:text-brand-strong">
          <EyeIcon aria-hidden className="shrink-0" />
          <span className="truncate">{m.employer_account_upload_new_file()} {file.name}</span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="sm"
        block
        icon={<XIcon aria-hidden />}
        aria-label={m.employer_account_upload_remove_file_aria({ fileName: file.name })}
        disabled={disabled}
        onClick={onRemove}
        className="mt-1"
      >
        {m.employer_account_upload_remove_file()}
      </Button>
    </li>
  )
}

function FilePreview({ preview, onClose }) {
  return (
    <Dialog open={Boolean(preview)} onClose={onClose} size="xl" title={preview?.name}>
      {preview && (preview.type.startsWith('image/')
        ? <img src={preview.url} alt={m.employer_account_upload_preview_alt({ fileName: preview.name })} className="mx-auto max-h-[70vh] max-w-full object-contain" />
        : preview.word
          ? (
              <div className="flex flex-col items-center gap-3 rounded-lg bg-subtle p-6 text-center text-sm text-fg-muted">
                <FileTextIcon aria-hidden className="text-5xl text-info" />
                <p>{m.employer_account_upload_docx_no_preview()}</p>
                <a className="ds-btn ds-btn--secondary" download={preview.name} href={preview.url}>{m.employer_account_upload_download_selected()}</a>
              </div>
            )
          : <iframe src={preview.url} title={m.employer_account_upload_preview_alt({ fileName: preview.name })} className="h-[70vh] w-full rounded border-0" />)}
    </Dialog>
  )
}

/**
 * Ô chọn tệp giấy tờ (lọc định dạng, tối đa 5MB) kèm danh sách tệp đã chọn và xem trước.
 * `files` là mảng `File`; `maxCount` giới hạn số tệp khi `multiple`.
 */
export default function EmployerDocumentUploadBox({
  accept,
  className = '',
  disabled,
  files = [],
  label,
  maxCount = 1,
  multiple = false,
  onFilesChange,
  uploadHint,
  uploadState,
}) {
  const [preview, setPreview] = useState(null)
  const limit = multiple ? maxCount : 1
  const uploadStateMeta = getUploadStatePresentation(uploadState)

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url)
  }, [preview])

  function openPreview(file) {
    if (typeof URL.createObjectURL !== 'function' || !(file instanceof Blob)) return
    setPreview({ name: file.name, type: file.type || '', word: isWordFile(file), url: URL.createObjectURL(file) })
  }

  return (
    <div className={`min-w-0 ${className}`}>
      {label && <h3 className="mb-2 text-sm font-semibold text-fg">{label} <span className="text-danger">*</span></h3>}
      <FileDrop
        accept={accept}
        multiple={multiple}
        maxSizeMb={MAX_FILE_SIZE_MB}
        disabled={disabled}
        title={multiple ? m.employer_account_upload_drop_many() : m.employer_account_upload_drop_one()}
        hint={uploadHint}
        onFiles={(picked) => onFilesChange(multiple ? [...files, ...picked].slice(-limit) : picked.slice(0, 1))}
        onReject={(messages) => messages.forEach((text) => message.error(text))}
      />
      {uploadStateMeta && <p className={`mt-2 text-xs ${uploadStateMeta.tone}`} role="status">{uploadStateMeta.text}</p>}
      {files.length > 0 && (
        <ul
          aria-label={label ? m.employer_account_upload_selected_for({ label }) : m.employer_account_upload_selected()}
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
        >
          {files.map((file, index) => (
            <SelectedFile
              key={fileKey(file, index)}
              file={file}
              disabled={disabled}
              onPreview={() => openPreview(file)}
              onRemove={() => onFilesChange(files.filter((_, fileIndex) => fileIndex !== index))}
            />
          ))}
        </ul>
      )}
      <FilePreview preview={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
