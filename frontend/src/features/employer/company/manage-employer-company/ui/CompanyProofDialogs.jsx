import { FileIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Dialog, FileDrop, FormField, IconButton, Input, RadioGroup, Segmented, Textarea } from '@/shared/ui/core'
import { isWebsiteUrl, PROOF_FILE_ACCEPT, validateProofFile } from '../model/company-form'
import { documentLabel, retainedDocumentTypes, sensitiveProofError } from '../model/company-documents'

const NOTE = 'm-0 text-xs text-fg-muted'

/** Ô chọn một giấy tờ: FileDrop khi chưa chọn, tên tệp kèm nút bỏ khi đã chọn. */
function ProofFile({ title, file, onChange, disabled }) {
  if (file) {
    return (
      <div className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-subtle px-3 py-2 text-sm">
        <FileIcon aria-hidden className="size-4 shrink-0 text-fg-muted" />
        <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
        <IconButton label={m.employer_company_form_delete_file({ name: file.name })} size="sm" disabled={disabled} onClick={() => onChange(null)}>
          <XIcon aria-hidden />
        </IconButton>
      </div>
    )
  }
  return (
    <FileDrop
      compact
      accept={PROOF_FILE_ACCEPT}
      maxSizeMb={5}
      disabled={disabled}
      title={title}
      hint={m.employer_company_form_file_hint()}
      onFiles={([picked]) => {
        const error = validateProofFile(picked)
        if (error) message.error(error)
        else onChange(picked)
      }}
      onReject={(errors) => errors.forEach((error) => message.error(error))}
    />
  )
}

const FOOTER = 'flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row'

/**
 * Đổi tên đăng ký/mã số thuế: lý do và hồ sơ chứng minh (giấy đăng ký doanh nghiệp, hoặc giấy
 * ủy quyền + giấy tờ định danh). Giấy tờ đã nộp ở lần trước còn hợp lệ thì không cần chọn lại.
 * `onConfirm({ reason, proofType, files })`.
 */
export function SensitiveChangeDialog({ open, onClose, onConfirm, request, documents, uploadStatus, busy, disabled }) {
  const form = useAppForm({ defaultValues: { update_reason: request?.reason || '', proof_type: request?.proof_type || 'business_registration' } })
  const [files, setFiles] = useState({})
  const proofType = useWatch({ control: form.control, name: 'proof_type' })
  const retained = retainedDocumentTypes(request)
  const replacing = new Set(documents.map((document) => document.doc_type))
  const setFile = (type) => (file) => {
    setFiles((current) => ({ ...current, [type]: file }))
    if (form.formState.isSubmitted) form.trigger('proof_type')
  }
  const submit = form.handleSubmit((values) => onConfirm({ reason: values.update_reason, proofType: values.proof_type, files }))
  const locked = disabled || busy

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!busy}
      size="lg"
      title={m.employer_company_form_sensitive_title()}
      description={m.employer_company_form_sensitive_alert_description()}
      footer={(
        <div className={FOOTER}>
          <Button onClick={onClose} disabled={busy}>{m.employer_company_cancel()}</Button>
          <Button variant="primary" type="submit" form="company-sensitive-change" loading={busy} disabled={disabled}>
            {m.employer_company_form_submit_review()}
          </Button>
        </div>
      )}
    >
      <FormProvider {...form}>
        <form id="company-sensitive-change" noValidate className="grid gap-4" onSubmit={submit}>
          {documents.length > 0 ? (
            <Alert tone="danger" title={m.employer_company_form_previous_documents_rejected()}>
              <ul className="m-0 grid list-none gap-1 p-0">
                {documents.map((document) => (
                  <li key={document.public_id || document.id}>
                    <strong>{documentLabel(document)}:</strong> {document.review_note || m.employer_company_form_choose_new_file_default()}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : (
            <Alert tone="warning" title={m.employer_company_form_sensitive_alert()} />
          )}
          {uploadStatus}
          <FormField
            name="update_reason"
            label={m.employer_company_form_update_reason()}
            required
            rules={{ validate: (value) => Boolean(value?.trim()) || m.employer_company_form_update_reason_required() }}
          >
            <Textarea rows={3} disabled={locked} />
          </FormField>
          <FormField
            name="proof_type"
            label={m.employer_company_form_proof_type()}
            group
            required
            rules={{ validate: (value) => sensitiveProofError({ proofType: value, files, request }) || true }}
          >
            <RadioGroup
              variant="card"
              disabled={locked}
              options={[
                { value: 'business_registration', label: m.employer_company_form_proof_business() },
                { value: 'authorization_and_id', label: m.employer_company_form_proof_authorization() },
              ]}
            />
          </FormField>
          {proofType === 'business_registration' ? (
            <div className="grid gap-2">
              <ProofFile title={m.employer_company_form_choose_business_proof()} file={files.business_registration} onChange={setFile('business_registration')} disabled={locked} />
              {!files.business_registration && retained.has('business_registration') && <p className={NOTE}>{m.employer_company_form_keeping_previous_document()}</p>}
              {replacing.has('business_registration') && !files.business_registration && <p className="m-0 text-xs text-danger">{m.employer_company_form_new_file_required()}</p>}
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <ProofFile title={m.employer_company_form_choose_authorization()} file={files.authorization_letter} onChange={setFile('authorization_letter')} disabled={locked} />
              <ProofFile title={m.employer_company_form_choose_identity_label()} file={files.identity_document} onChange={setFile('identity_document')} disabled={locked} />
              {!files.authorization_letter && !files.identity_document && retained.has('authorization_letter') && retained.has('identity_document') && (
                <p className={`${NOTE} sm:col-span-2`}>{m.employer_company_form_keeping_previous_documents()}</p>
              )}
              {(replacing.has('authorization_letter') || replacing.has('identity_document')) && (
                <p className="m-0 text-xs text-danger sm:col-span-2">{m.employer_company_form_new_files_required()}</p>
              )}
            </div>
          )}
        </form>
      </FormProvider>
    </Dialog>
  )
}

/**
 * Chứng minh tên thương mại bằng giấy tờ (ảnh/PDF) hoặc website. Lưu chỉ ghi vào form; tệp được
 * tải lên khi gửi form. `onSave({ source_type: 'file', file } | { source_type: 'website', file_url })`.
 */
export function TradeNameProofDialog({ open, current, onClose, onSave, disabled }) {
  const [source, setSource] = useState('file')
  const [file, setFile] = useState(null)
  const [website, setWebsite] = useState('')
  const [lastOpen, setLastOpen] = useState(false)
  // Mỗi lần mở: bắt đầu từ chứng minh đang có.
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) {
      setSource(current?.source_type || 'file')
      setFile(current?.source_type === 'file' ? current.file || null : null)
      setWebsite(current?.source_type === 'website' ? current.file_url : '')
    }
  }

  function save() {
    if (source === 'file') {
      if (!file) {
        message.error(m.employer_company_form_trade_proof_required())
        return
      }
      onSave({ source_type: 'file', file })
      return
    }
    const url = website.trim()
    if (!isWebsiteUrl(url)) {
      message.error(m.employer_company_form_trade_proof_url_invalid())
      return
    }
    onSave({ source_type: 'website', file_url: url })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={m.employer_company_form_trade_proof_title()}
      footer={(
        <div className={FOOTER}>
          <Button onClick={onClose}>{m.employer_company_cancel()}</Button>
          <Button variant="primary" disabled={disabled} onClick={save}>{m.employer_company_content_save()}</Button>
        </div>
      )}
    >
      <div className="grid gap-4">
        <Segmented
          aria-label={m.employer_company_form_trade_proof_title()}
          value={source}
          onChange={setSource}
          options={[{ value: 'file', label: m.employer_company_form_trade_proof_source_file() }, { value: 'website', label: 'Website' }]}
        />
        {source === 'file'
          ? <ProofFile title={m.employer_company_form_choose_file()} file={file} onChange={setFile} disabled={disabled} />
          : <Input type="url" inputMode="url" aria-label="Website" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" />}
      </div>
    </Dialog>
  )
}
