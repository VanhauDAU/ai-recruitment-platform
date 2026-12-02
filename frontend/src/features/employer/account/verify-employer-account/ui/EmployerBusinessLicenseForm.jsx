import { PencilIcon } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { employerProfileKeys, withVerificationFlowParam } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_BUSINESS_LICENSE_URL, EMPLOYER_COMPANY_SETTINGS_URL, EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Dialog, Field, QueryState, RadioGroup, SkeletonText, TextLink } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import {
  currentDocumentSet,
  documentStatus,
  mergeSubmittedDocuments,
  savedDocumentsFromResponse,
  submitBusinessDocuments,
} from '../model/business-document-set'
import { needsCorrection } from '../model/document-status'
import { useEmployerDocument } from '../model/use-employer-document'
import DocumentStatusBadge from './DocumentStatusBadge'
import { EmployerBusinessDocumentCard } from './EmployerBusinessDocumentCard'
import EmployerVerificationLifecycleAlert from './EmployerVerificationLifecycleAlert'

// Hướng dẫn đăng tải chưa có khóa cấu hình hệ thống (chỉ DPA có) nên giữ liên kết ở đây.
const UPLOAD_GUIDE_URL = 'https://drive.google.com/file/d/1yYXQMXUjW7_vF3dlpsQd0EBo8WinH9K-/view'
const COMPANY_UPDATE_URL = `${EMPLOYER_COMPANY_SETTINGS_URL}?update=true`
const METHOD_OPTIONS = [
  { value: 'business_registration', label: m.employer_account_docs_business_or_equivalent() },
  { value: 'authorization_and_id', label: m.employer_account_docs_authorization_and_id() },
]
const ofType = (documents, type) => documents.filter((document) => document.doc_type === type)
const keyOf = (document) => document.public_id || document.id

function SubmittedDialog({ open, approved, siteName, nextStep, onClose, onNavigate }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={m.employer_account_docs_modal_title()}
      footer={approved ? (
        <Button variant="primary" onClick={onClose}>{m.employer_account_docs_modal_ok()}</Button>
      ) : (
        <>
          <Button onClick={onClose}>{m.employer_account_docs_modal_ok()}</Button>
          <Button onClick={() => onNavigate(EMPLOYER_VERIFY_URL)}>{m.employer_account_flow_back_to_checklist()}</Button>
          {nextStep && (
            <Button variant="primary" onClick={() => onNavigate(nextStep.to)}>
              {m.employer_account_flow_next_step({ title: nextStep.shortTitle })}
            </Button>
          )}
        </>
      )}
    >
      <p className="text-sm leading-6 text-fg-muted">{m.employer_account_docs_submitted_notice({ siteName })}</p>
    </Dialog>
  )
}

/**
 * Giấy đăng ký doanh nghiệp (hoặc giấy ủy quyền + định danh). Đã nộp thì xem trạng thái từng
 * tệp, "Chỉnh sửa" để thay tệp bị yêu cầu bổ sung hoặc đổi phương thức; khóa khi hồ sơ đã
 * bị từ chối cuối đủ số lần.
 */
export default function EmployerBusinessLicenseForm() {
  const doc = useEmployerDocument({ stepKey: 'business_doc_current', route: EMPLOYER_BUSINESS_LICENSE_URL })
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [method, setMethod] = useState('business_registration')
  const [businessFiles, setBusinessFiles] = useState([])
  const [authorizationFiles, setAuthorizationFiles] = useState([])
  const [identityFiles, setIdentityFiles] = useState([])
  const [replacementFiles, setReplacementFiles] = useState({})
  const [editing, setEditing] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [uploadState, setUploadState] = useState(null)

  const verificationCase = doc.profile.verification_case || {}
  const locked = Boolean(verificationCase.resubmission_locked)
  const companyLinked = Boolean(doc.profile.onboarding?.company_linked)
  const saved = currentDocumentSet(doc.documents)
  const savedStatus = documentStatus(saved.documents)
  const showForm = (!savedStatus || editing) && !locked
  const preserving = Boolean(editing && saved.method && saved.method === method)
  const activeMethod = showForm ? method : saved.method
  const replacements = Object.values(replacementFiles).flatMap(({ document, files }) => (files[0] ? [{ document, file: files[0] }] : []))
  const replacedKeys = new Set(replacements.map(({ document }) => keyOf(document)))
  const corrections = saved.documents.filter((document) => needsCorrection(document.status))
  const hasRequiredFiles = preserving
    ? corrections.length
      ? corrections.every((document) => replacedKeys.has(keyOf(document)))
      : Boolean(replacements.length || identityFiles.length)
    : method === 'business_registration'
      ? businessFiles.length > 0
      : authorizationFiles.length > 0 && identityFiles.length > 0
  const saveHint = locked
    ? m.employer_account_docs_hint_locked()
    : !companyLinked
      ? m.employer_account_docs_hint_company()
      : !hasRequiredFiles
        ? preserving && corrections.length
          ? m.employer_account_docs_hint_replace_all()
          : method === 'business_registration' ? m.employer_account_docs_hint_business() : m.employer_account_docs_hint_authorization()
        : undefined

  function resetSelection() {
    setBusinessFiles([])
    setAuthorizationFiles([])
    setIdentityFiles([])
    setReplacementFiles({})
  }

  const submit = useMutation({
    mutationFn: (variables) => submitBusinessDocuments({ ...variables, onUploadStateChange: setUploadState }),
    onSuccess: async (response, variables) => {
      queryClient.setQueryData(
        employerProfileKeys.companyDocumentList('mine'),
        (cached) => mergeSubmittedDocuments(cached, savedDocumentsFromResponse(response), variables),
      )
      resetSelection()
      setEditing(false)
      setUploadState(null)
      const { profile } = await doc.refresh({ documents: false })
      if (doc.fromVerify) {
        message.success(m.employer_account_docs_submitted_toast(), {
          description: m.employer_account_docs_submitted_notice({ siteName: doc.siteName }),
        })
        doc.continueFlow(profile)
        return
      }
      setSubmitted(true)
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_account_docs_save_failed())),
  })

  function startEditing() {
    setMethod(saved.method || 'business_registration')
    setReplacementFiles({})
    setEditing(true)
  }

  // Sửa trong cùng phương thức thì hiện tệp đã nộp để thay từng tệp; đổi phương thức thì nộp lại cả bộ.
  const cardProps = (type) => ({
    savedDocuments: showForm ? (preserving ? ofType(saved.documents, type) : []) : ofType(saved.documents, type),
    editing: preserving,
    disabled: submit.isPending,
    replacementFiles,
    onReplacementFilesChange: (document, files) => setReplacementFiles((current) => ({ ...current, [keyOf(document)]: { document, files } })),
    onViewDocument: doc.openDocument,
    viewingDocument: doc.openingDocument,
    uploadState,
  })

  return (
    <QueryState query={doc.profileQuery} skeleton={<SkeletonText lines={10} />} isEmpty={() => false}>
      <div className="flex flex-col gap-5">
        <EmployerVerificationLifecycleAlert verificationCase={verificationCase} />
        {locked && (
          <Alert tone="danger" title={m.employer_account_docs_locked_title()}>
            {m.employer_account_docs_locked_desc({ count: verificationCase.final_rejection_count || 3, limit: verificationCase.rejection_limit || 3 })}
          </Alert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-fg">{m.employer_account_docs_heading()}</h2>
            <DocumentStatusBadge status={savedStatus} scope="set" />
          </div>
          {savedStatus && !editing && (
            <Button icon={<PencilIcon aria-hidden />} aria-label={m.employer_account_docs_edit_aria()} disabled={locked} onClick={startEditing}>
              {m.employer_account_docs_edit()}
            </Button>
          )}
        </div>

        <Field
          group
          label={<>{m.employer_account_docs_choose_method()}<TextLink href={UPLOAD_GUIDE_URL} target="_blank" rel="noreferrer">{m.employer_account_docs_guide_link()}</TextLink></>}
        >
          <RadioGroup variant="card" options={METHOD_OPTIONS} value={activeMethod} onChange={setMethod} disabled={!showForm} />
        </Field>

        {activeMethod === 'business_registration' && (
          <EmployerBusinessDocumentCard
            {...cardProps('business_registration')}
            label={m.employer_account_docs_business_or_equivalent()}
            variant="business"
            files={businessFiles}
            onFilesChange={setBusinessFiles}
            noticeDocument={m.employer_account_docs_business_registration()}
            submittedFileLabel={m.employer_account_docs_business_registration()}
          />
        )}
        {activeMethod === 'authorization_and_id' && (
          <>
            <EmployerBusinessDocumentCard
              {...cardProps('authorization_letter')}
              label={m.employer_account_docs_authorization_letter()}
              variant="authorization"
              showTemplate
              files={authorizationFiles}
              onFilesChange={setAuthorizationFiles}
              noticeDocument={m.employer_account_docs_authorization_letter()}
              submittedFileLabel={m.employer_account_docs_authorization_letter()}
            />
            <EmployerBusinessDocumentCard
              {...cardProps('identity_document')}
              label={m.employer_account_docs_identity_document_full()}
              variant="identity"
              files={identityFiles}
              onFilesChange={setIdentityFiles}
              allowNewFiles={preserving}
              submittedFileLabel={m.employer_account_docs_identity_document()}
            />
          </>
        )}

        {showForm && (
          <StickyActions
            status={!companyLinked && (
              <>
                {m.employer_account_docs_need_company_before()}
                <TextLink to={doc.fromVerify ? withVerificationFlowParam(COMPANY_UPDATE_URL) : COMPANY_UPDATE_URL}>
                  {m.employer_account_docs_need_company_link()}
                </TextLink>
                {m.employer_account_docs_need_company_after()}
              </>
            )}
          >
            {editing && (
              <Button disabled={submit.isPending} onClick={() => { resetSelection(); setEditing(false) }}>
                {m.employer_account_docs_cancel()}
              </Button>
            )}
            <Button
              variant="primary"
              disabled={locked || !companyLinked || !hasRequiredFiles}
              loading={submit.isPending}
              title={saveHint}
              onClick={() => submit.mutate({
                selectedMethod: method,
                businessFile: businessFiles[0],
                authorizationFiles,
                identityFiles,
                replacements,
                preserveExisting: preserving,
              })}
            >
              {m.employer_account_docs_save()}
            </Button>
          </StickyActions>
        )}

        <SubmittedDialog
          open={submitted}
          approved={Boolean(doc.profile.verification_approved || verificationCase.status === 'approved' || doc.profile.onboarding?.representative_verified)}
          siteName={doc.siteName}
          nextStep={doc.nextStep()}
          onClose={() => setSubmitted(false)}
          onNavigate={(to) => {
            setSubmitted(false)
            navigate(to)
          }}
        />
      </div>
    </QueryState>
  )
}
