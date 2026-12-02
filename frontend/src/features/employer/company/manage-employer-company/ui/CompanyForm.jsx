import { useQuery } from '@tanstack/react-query'
import { UploadIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { employerProfileKeys, getEmployerCompanyDocuments } from '@/entities/account/employer-profile'
import { getUploadStatePresentation } from '@/shared/api/upload-session'
import { m } from '@/shared/config/i18n'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import { companyFormDefaults, hasCompanyFormValueChanges, isSensitiveCompanyChange, isTradeNameRequired } from '../model/company-form'
import { documentLabel, documentsNeedingAction } from '../model/company-documents'
import { useCompanyUploads } from '../model/use-company-uploads'
import { useSaveCompany } from '../model/use-save-company'
import CompanyGalleryPanel from './CompanyGalleryPanel'
import { CompanyAboutPanel, CompanyContactPanel, CompanyOperationsPanel } from './CompanyFormSections'
import CompanyLegalPanel from './CompanyLegalPanel'
import CompanyLogoPanel from './CompanyLogoPanel'
import { SensitiveChangeDialog, TradeNameProofDialog } from './CompanyProofDialogs'

/**
 * Form công ty: tạo mới (chưa liên kết) hoặc gửi yêu cầu cập nhật công ty đang liên kết
 * (`company`, kèm `pendingRequest` khi sửa tiếp yêu cầu đang mở). Đổi tên đăng ký/mã số thuế mở
 * hộp thoại lý do + giấy tờ trước khi gửi. `notice` thay thông báo đầu form (lỗi đồng bộ).
 */
export default function CompanyForm({ catalogs, industries, disabled, company = null, pendingRequest = null, canManageMedia = true, notice, onCompleted, onCancel }) {
  const isEdit = Boolean(company)
  const pendingChanges = pendingRequest?.changes
  const initialValues = useMemo(() => companyFormDefaults(company, pendingChanges), [company, pendingChanges])
  const form = useAppForm({ defaultValues: initialValues })
  const values = useWatch({ control: form.control })
  const uploads = useCompanyUploads({ company, pendingRequest })
  const [tradeNameTouched, setTradeNameTouched] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [pendingValues, setPendingValues] = useState(null)
  const save = useSaveCompany({ form, company, pendingRequest, uploads, onCompleted })
  const documentsQuery = useQuery({ queryKey: employerProfileKeys.companyDocuments, queryFn: getEmployerCompanyDocuments, enabled: isEdit })
  const savedTradeProof = (documentsQuery.data || []).find((item) => item.doc_type === 'trade_name_proof') || null
  const documents = documentsNeedingAction(pendingRequest)
  const locked = disabled || save.isPending
  const mediaLocked = locked || !canManageMedia
  const current = { ...initialValues, ...values }
  const hasChanges = !isEdit || hasCompanyFormValueChanges(current, initialValues) || uploads.hasChanges
  const tradeNameRequired = isTradeNameRequired(current, { company, pendingChanges, touched: tradeNameTouched })
  const uploadState = getUploadStatePresentation(uploads.uploadState)
  const uploadStatus = uploadState && <span className={uploadState.tone} role="status">{uploadState.text}</span>
  useUnsavedChanges(!save.isSuccess && (form.formState.isDirty || uploads.hasChanges))

  const submit = form.handleSubmit((formValues) => {
    if (locked) return
    if (isEdit && !hasChanges) {
      message.info(m.employer_company_form_no_changes())
      return
    }
    if (isSensitiveCompanyChange(formValues, company)) {
      setPendingValues(formValues)
      setDialog('sensitive')
      return
    }
    save.mutate({ values: formValues })
  })

  // Quản trị viên trả lại giấy tờ: mở thẳng ô thay thế đúng loại.
  function openRequestedDocuments() {
    if (documents.some((document) => document.doc_type === 'trade_name_proof')) {
      setDialog('trade')
      return
    }
    setPendingValues(form.getValues())
    setDialog('sensitive')
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="grid gap-4" onSubmit={submit}>
        {notice || (documents.length > 0 && (
          <Alert
            tone="warning"
            title={m.employer_company_form_documents_needed()}
            action={<Button size="sm" variant="primary" icon={<UploadIcon aria-hidden />} disabled={locked} onClick={openRequestedDocuments}>{m.employer_company_form_choose_replacement()}</Button>}
          >
            <ul className="m-0 grid list-none gap-1 p-0">
              {documents.map((document) => (
                <li key={document.public_id || document.id}>
                  <strong>{documentLabel(document)}:</strong> {document.review_note || m.employer_company_form_upload_new_default()}
                </li>
              ))}
            </ul>
          </Alert>
        ))}
        <CompanyLogoPanel
          uploads={uploads}
          currentUrl={pendingRequest?.media_previews?.logo_url || company?.logo_url}
          disabled={mediaLocked}
          household={current.business_type === 'household'}
        />
        <CompanyLegalPanel
          catalogs={catalogs}
          initialValues={initialValues}
          isEdit={isEdit}
          tradeNameRequired={tradeNameRequired}
          onTradeNameTouched={() => setTradeNameTouched(true)}
          tradeProof={uploads.tradeProof || savedTradeProof}
          onEditTradeProof={() => setDialog('trade')}
          disabled={locked}
        />
        <CompanyOperationsPanel catalogs={catalogs} industries={industries} disabled={locked} />
        <CompanyContactPanel initialValues={initialValues} disabled={locked} />
        <CompanyAboutPanel initialValues={initialValues} isEdit={isEdit} disabled={locked} />
        <CompanyGalleryPanel company={company} pendingRequest={pendingRequest} uploads={uploads} canManageMedia={canManageMedia} disabled={mediaLocked} />
        <StickyActions status={uploadStatus}>
          {onCancel && <Button disabled={save.isPending} onClick={onCancel}>{m.employer_company_form_back()}</Button>}
          <Button
            type="submit"
            variant="primary"
            disabled={disabled || !hasChanges}
            loading={save.isPending}
            title={isEdit && !hasChanges ? m.employer_company_form_change_required() : undefined}
          >
            {isEdit ? m.employer_company_form_submit_update() : m.employer_company_form_save_link()}
          </Button>
        </StickyActions>
      </form>
      {/* Hộp thoại nằm ngoài <form>: sự kiện submit của form trong hộp thoại không nổi lên form chính. */}
      {isEdit && (
        <SensitiveChangeDialog
          open={dialog === 'sensitive'}
          onClose={() => setDialog(null)}
          onConfirm={(proof) => save.mutate({ values: pendingValues, proof }, { onSuccess: () => setDialog(null) })}
          request={pendingRequest}
          documents={documents}
          uploadStatus={uploadStatus}
          busy={save.isPending}
          disabled={disabled}
        />
      )}
      <TradeNameProofDialog
        open={dialog === 'trade'}
        current={uploads.tradeProof || savedTradeProof}
        disabled={locked}
        onClose={() => setDialog(null)}
        onSave={(proof) => {
          uploads.setTradeProof(proof)
          setDialog(null)
        }}
      />
    </FormProvider>
  )
}
