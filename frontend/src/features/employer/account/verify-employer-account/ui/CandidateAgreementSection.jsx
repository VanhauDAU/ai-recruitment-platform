import { DownloadIcon, FileTextIcon, PencilIcon, TriangleAlertIcon } from 'lucide-react'
import { settingText, useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Checkbox, LinkButton, TextLink } from '@/shared/ui/core'
import { Panel, StickyActions } from '@/shared/ui/layout'
import { DOCUMENT_STATUS, needsCorrection } from '../model/document-status'
import { CandidateAgreementDocumentLink } from './CandidateAgreementDocumentLink'
import DocumentStatusBadge from './DocumentStatusBadge'
import EmployerDocumentUploadBox from './EmployerDocumentUploadBox'

// Mặc định là mẫu của ProCV; admin đổi qua cấu hình `employer_dpa_template_url`.
const DPA_TEMPLATE_URL = '/documents/procv-mau-thong-bao-xu-ly-dlcn-ung-vien.docx'
const DOCUMENT_LINK = 'group flex min-w-0 items-center gap-2 rounded-lg bg-subtle px-4 py-3 text-left text-sm font-medium text-fg hover:bg-brand-soft hover:text-brand-strong'

function AgreementTemplate() {
  const { settings } = useSiteSettings()
  return (
    <aside className="flex flex-col items-center gap-3 text-center">
      <p className="text-sm font-medium text-fg">{m.employer_account_dpa_template()}</p>
      <LinkButton href={settingText(settings.employer_dpa_template_url, DPA_TEMPLATE_URL)} download target={undefined} rel={undefined} size="sm" icon={<DownloadIcon aria-hidden />}>
        {m.employer_account_dpa_download_template()}
      </LinkButton>
    </aside>
  )
}

/**
 * Văn bản thỏa thuận xử lý DLCN giữa ứng viên và NTD: đã nộp thì xem tệp và trạng thái,
 * "Chỉnh sửa" để nộp bản thay thế (kèm cam kết); chưa nộp thì ô chọn tệp.
 */
export default function CandidateAgreementSection({
  sectionRef,
  document,
  status,
  editing,
  onEdit,
  onCancel,
  files,
  onFilesChange,
  accepted,
  onAcceptedChange,
  onSave,
  submitting,
  uploadState,
  onOpenDocument,
  openingDocument,
  siteName,
  guideUrl,
}) {
  const submitted = Boolean(status)
  const showForm = !submitted || editing
  const documentName = m.employer_account_dpa_document_name()

  return (
    <div ref={sectionRef}>
      <Panel
        title={m.employer_account_dpa_candidate_heading()}
        actions={(
          <>
            <DocumentStatusBadge status={status} />
            {submitted && !editing && (
              <Button size="sm" icon={<PencilIcon aria-hidden />} aria-label={m.employer_account_dpa_edit_aria()} onClick={onEdit}>
                {m.employer_account_docs_edit()}
              </Button>
            )}
          </>
        )}
      >
        <div className="flex flex-col gap-4">
          {guideUrl && (
            <p className="text-sm text-fg-subtle">
              {m.employer_account_dpa_guide_intro()}
              <TextLink href={guideUrl} target="_blank" rel="noreferrer">{m.employer_account_docs_guide_link()}</TextLink>
            </p>
          )}
          {needsCorrection(status) && (
            <Alert tone={DOCUMENT_STATUS[status].tone} title={DOCUMENT_STATUS[status].label()}>
              {document?.review_note || m.employer_account_docs_no_review_note()}
            </Alert>
          )}

          {showForm ? (
            <>
              <div className="grid items-start gap-6 rounded-lg border border-line p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_200px]">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-fg">{m.employer_account_dpa_agreement_label()} <span className="text-danger">*</span></h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-fg-subtle">{m.employer_account_dpa_agreement_desc()}</p>
                  {editing && document && (
                    <CandidateAgreementDocumentLink
                      ariaLabel={m.employer_account_dpa_current_file({ name: documentName })}
                      className={`${DOCUMENT_LINK} mt-4`}
                      document={document}
                      onOpenDocument={onOpenDocument}
                      openingDocument={openingDocument}
                    >
                      <FileTextIcon aria-hidden className="shrink-0 text-brand-strong" />
                      {m.employer_account_dpa_current_file({ name: documentName })}
                    </CandidateAgreementDocumentLink>
                  )}
                  <EmployerDocumentUploadBox
                    accept=".docx,.pdf"
                    className="mt-4"
                    disabled={submitting}
                    files={files}
                    onFilesChange={onFilesChange}
                    uploadHint={m.employer_account_dpa_upload_hint()}
                    uploadState={uploadState}
                  />
                  <p className="mt-2 flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs leading-5 text-warning">
                    <TriangleAlertIcon aria-hidden className="mt-0.5 shrink-0" />
                    {m.employer_account_dpa_upload_notice()}
                  </p>
                </div>
                <AgreementTemplate />
              </div>
              <Checkbox checked={accepted} onChange={onAcceptedChange}>{m.employer_account_dpa_commitment({ siteName })}</Checkbox>
              <StickyActions>
                {submitted && <Button disabled={submitting} onClick={onCancel}>{m.employer_account_docs_cancel()}</Button>}
                <Button variant="primary" disabled={!files.length || !accepted} loading={submitting} onClick={onSave}>
                  {m.employer_account_docs_save()}
                </Button>
              </StickyActions>
            </>
          ) : document ? (
            <div className="grid min-w-0 items-center gap-6 rounded-lg border border-line p-4 sm:grid-cols-[minmax(0,1fr)_200px] sm:p-5">
              <CandidateAgreementDocumentLink
                ariaLabel={documentName}
                className={DOCUMENT_LINK}
                document={document}
                onOpenDocument={onOpenDocument}
                openingDocument={openingDocument}
              >
                <FileTextIcon aria-hidden className="shrink-0 text-brand-strong" />
                <span className="truncate">{documentName}</span>
              </CandidateAgreementDocumentLink>
              <AgreementTemplate />
            </div>
          ) : <p className="text-sm text-fg-subtle">{m.employer_account_dpa_syncing()}</p>}
        </div>
      </Panel>
    </div>
  )
}
