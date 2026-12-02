import { DownloadIcon, FileTextIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Alert, Button, LinkButton } from '@/shared/ui/core'
import { needsCorrection } from '../model/document-status'
import DocumentStatusBadge from './DocumentStatusBadge'
import EmployerDocumentUploadBox from './EmployerDocumentUploadBox'

// Mẫu giấy ủy quyền và ảnh minh họa chưa có trong cấu hình hệ thống nên giữ ở đây.
const AUTHORIZATION_TEMPLATE_URL = 'https://docs.google.com/document/d/1_cQDRuVuibU7XP1YPcsjpSYB8jokcqyR/edit?usp=sharing&ouid=111388583364027655585&rtpof=true&sd=true'
const ACCEPTED_FILE_TYPES = '.jpeg,.jpg,.png,.pdf'
const MAX_FILES_PER_DOCUMENT_TYPE = 10
const SAMPLE_IMAGES = {
  business: { src: '/images/employer/business-registration-sample.jpg', alt: m.employer_account_docs_sample_business_alt },
  authorization: { src: '/images/employer/authorization-sample.jpg', alt: m.employer_account_docs_sample_authorization_alt },
  identity: { src: '/images/employer/identity-sample.jpg', alt: m.employer_account_docs_sample_identity_alt },
}
const documentKey = (document) => document.public_id || document.id

function UploadNotice({ documentName }) {
  return (
    <div className="mt-2 flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs leading-5 text-warning">
      <TriangleAlertIcon aria-hidden className="mt-0.5 shrink-0" />
      <ul className="list-disc space-y-0.5 pl-3">
        <li>{m.employer_account_docs_notice_complete()}</li>
        {documentName && <li>{m.employer_account_docs_notice_match_before()}{documentName}{m.employer_account_docs_notice_match_after()}</li>}
      </ul>
    </div>
  )
}

// Một tệp đã nộp: mở xem, trạng thái, lý do bổ sung và (khi sửa) chọn tệp thay thế.
function SubmittedDocument({ document, name, editing, disabled, replacement, onReplace, onViewDocument, viewingDocument, uploadState }) {
  const [expanded, setExpanded] = useState(false)
  const correction = needsCorrection(document.status)
  const selected = Boolean(replacement?.length)
  const replacing = correction || selected || expanded

  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          icon={<FileTextIcon aria-hidden />}
          aria-label={m.employer_account_docs_view_submitted_aria({ fileName: name })}
          disabled={viewingDocument}
          onClick={() => onViewDocument(document)}
          className="max-w-full"
        >
          <span className="truncate">{viewingDocument ? m.employer_account_docs_opening_file() : name}</span>
        </Button>
        <DocumentStatusBadge status={document.status || 'pending'} />
      </div>
      {correction && (
        <div className="mt-2">
          <Alert tone={document.status === 'rejected' ? 'danger' : 'warning'} title={document.review_note || m.employer_account_docs_no_review_note()} />
        </div>
      )}
      {editing && (
        <div className="mt-3">
          {!replacing ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-subtle px-3 py-2">
              <span className="text-xs text-fg-subtle">{m.employer_account_docs_file_kept()}</span>
              <Button size="sm" onClick={() => setExpanded(true)}>{m.employer_account_docs_replace_file()}</Button>
            </div>
          ) : (
            <>
              {!correction && !selected && (
                <Button variant="link" size="sm" className="mb-1" onClick={() => setExpanded(false)}>{m.employer_account_docs_keep_file()}</Button>
              )}
              <EmployerDocumentUploadBox
                accept={ACCEPTED_FILE_TYPES}
                disabled={disabled}
                files={replacement || []}
                label={m.employer_account_docs_replacement_for({ fileName: name })}
                onFilesChange={onReplace}
                uploadHint={m.employer_account_docs_upload_hint()}
                uploadState={uploadState}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Một loại giấy tờ (giấy phép, ủy quyền, định danh): đã nộp thì liệt kê tệp và trạng thái
 * (sửa thì cho thay từng tệp, thêm ảnh định danh); chưa nộp thì ô chọn tệp. Bên phải là ảnh
 * minh họa và mẫu tải về.
 */
export function EmployerBusinessDocumentCard({
  label,
  files,
  onFilesChange,
  variant,
  noticeDocument,
  showTemplate = false,
  disabled,
  savedDocuments = [],
  submittedFileLabel,
  onViewDocument,
  viewingDocument,
  editing = false,
  replacementFiles = {},
  onReplacementFilesChange,
  allowNewFiles = false,
  uploadState,
}) {
  const [addingFiles, setAddingFiles] = useState(false)
  const multiple = variant === 'identity'
  const sample = SAMPLE_IMAGES[variant]
  const uploadHint = multiple
    ? m.employer_account_docs_upload_hint_max({ max: MAX_FILES_PER_DOCUMENT_TYPE })
    : m.employer_account_docs_upload_hint()

  return (
    <section className="min-w-0 rounded-lg border border-line p-4 sm:p-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_200px]">
        <div className="min-w-0">
          {savedDocuments.length > 0 ? (
            <>
              <h3 className="mb-2 text-sm font-semibold text-fg">{label} <span className="text-danger">*</span></h3>
              <div className="grid gap-2">
                {savedDocuments.map((document, index) => (
                  <SubmittedDocument
                    key={documentKey(document)}
                    document={document}
                    name={`${submittedFileLabel}${savedDocuments.length > 1 ? ` ${index + 1}` : ''}`}
                    editing={editing}
                    disabled={disabled}
                    replacement={replacementFiles[documentKey(document)]?.files}
                    onReplace={(next) => onReplacementFilesChange(document, next)}
                    onViewDocument={onViewDocument}
                    viewingDocument={viewingDocument}
                    uploadState={uploadState}
                  />
                ))}
              </div>
              {editing && allowNewFiles && savedDocuments.length < MAX_FILES_PER_DOCUMENT_TYPE && (
                <div className="mt-4">
                  {!addingFiles && !files.length ? (
                    <Button onClick={() => setAddingFiles(true)}>{m.employer_account_docs_add_identity_images()}</Button>
                  ) : (
                    <>
                      {!files.length && (
                        <Button variant="link" size="sm" className="mb-1" onClick={() => setAddingFiles(false)}>{m.employer_account_docs_skip_add_file()}</Button>
                      )}
                      <EmployerDocumentUploadBox
                        accept={ACCEPTED_FILE_TYPES}
                        label={m.employer_account_docs_add_label({ label })}
                        files={files}
                        onFilesChange={onFilesChange}
                        disabled={disabled}
                        maxCount={MAX_FILES_PER_DOCUMENT_TYPE - savedDocuments.length}
                        multiple
                        uploadHint={uploadHint}
                        uploadState={uploadState}
                      />
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <EmployerDocumentUploadBox
                accept={ACCEPTED_FILE_TYPES}
                label={label}
                files={files}
                onFilesChange={onFilesChange}
                disabled={disabled}
                maxCount={MAX_FILES_PER_DOCUMENT_TYPE}
                multiple={multiple}
                uploadHint={uploadHint}
                uploadState={uploadState}
              />
              <UploadNotice documentName={noticeDocument} />
            </>
          )}
        </div>
        <aside className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm font-medium text-fg">{m.employer_account_docs_sample()}</p>
          <img src={sample.src} alt={sample.alt()} className="h-32 max-w-44 rounded border border-line bg-surface object-contain" loading="lazy" />
          {showTemplate && (
            <LinkButton href={AUTHORIZATION_TEMPLATE_URL} size="sm" icon={<DownloadIcon aria-hidden />}>
              {m.employer_account_docs_download_authorization_template()}
            </LinkButton>
          )}
        </aside>
      </div>
    </section>
  )
}
