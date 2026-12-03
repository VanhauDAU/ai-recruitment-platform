import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRightIcon, EyeIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminEmployerVerificationKeys,
  COMPANY_UPDATE_REASONS,
  DOCUMENT_REVIEW_REASONS,
  getAdminCompanyUpdateDocumentContent,
  getAdminCompanyUpdateRequest,
  refreshAdminCompanyUpdateTaxLookup,
  reviewAdminCompanyUpdateDocument,
  reviewAdminCompanyUpdateRequest,
  startAdminCompanyUpdateReview,
} from '@/entities/company/admin-employer-verification'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { message } from '@/shared/lib/toast'
import { Alert, Badge, Button, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { statusTone } from '../model/status-tone'
import CompanyUpdateComparisonDialog from './CompanyUpdateComparisonDialog'
import ReviewReasonDialog from './ReviewReasonDialog'

const CLOSED_STATUSES = ['approved', 'rejected', 'withdrawn', 'cancelled']

const DOCUMENT_DONE = {
  approved: 'Đã duyệt giấy tờ.',
  changes_requested: 'Đã yêu cầu nhà tuyển dụng bổ sung giấy tờ. Lý do đã được hiển thị cho họ.',
  rejected: 'Đã từ chối giấy tờ và lưu lý do.',
}

const REQUEST_DONE = {
  approved: 'Đã áp dụng thay đổi công ty.',
  changes_requested: 'Đã yêu cầu nhà tuyển dụng chỉnh sửa và nộp lại.',
  rejected: 'Đã từ chối yêu cầu cập nhật.',
}

/** Bằng chứng đã duyệt đủ để áp dụng thay đổi pháp lý (không nhạy cảm thì không cần). */
function canApplyRequest(updateRequest, currentDocuments) {
  if (!updateRequest.is_sensitive) return true
  const approved = new Set(currentDocuments.filter((document) => document.status === 'approved').map((document) => document.doc_type))
  return updateRequest.proof_type === 'business_registration'
    ? approved.has('business_registration')
    : approved.has('authorization_letter') && approved.has('identity_document')
}

/** Yêu cầu sửa thông tin công ty đang mở của tài khoản: tóm tắt một dòng, đối chiếu trong hộp thoại. */
export default function CompanyUpdateReviewPanel({ companyPublicId, requestPublicId, requesterPublicId, onChanged }) {
  const queryClient = useQueryClient()
  const [reasonState, setReasonState] = useState(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [conflict, setConflict] = useState(null)
  const query = useQuery({
    queryKey: adminEmployerVerificationKeys.companyUpdate(requestPublicId),
    queryFn: ({ signal }) => getAdminCompanyUpdateRequest(requestPublicId, { signal }),
    enabled: Boolean(requestPublicId),
  })
  const updateRequest = query.data
  // Xung đột dữ liệu nền chỉ đúng với phiên bản yêu cầu lúc bấm duyệt; tải lại là hết.
  const versionKey = `${updateRequest?.public_id}:${updateRequest?.lock_version}`
  const requestConflict = conflict?.versionKey === versionKey ? conflict.message : ''

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: adminEmployerVerificationKeys.companyUpdate(requestPublicId),
      exact: true,
    })
    await onChanged?.()
  }
  const revisionGuard = () => ({
    lock_version: updateRequest.lock_version,
    revision_public_id: updateRequest.current_revision_public_id,
  })
  const documentMutation = useMutation({
    mutationFn: ({ document, decision, reason = '' }) => reviewAdminCompanyUpdateDocument(
      updateRequest.public_id,
      document.public_id,
      { decision, reason, ...revisionGuard() },
    ),
    onSuccess: async (_, { decision }) => {
      message.success(DOCUMENT_DONE[decision])
      setReasonState(null)
      await refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  })
  const requestMutation = useMutation({
    mutationFn: ({ decision, note = '' }) => reviewAdminCompanyUpdateRequest(
      updateRequest.public_id,
      { decision, note, ...revisionGuard() },
    ),
    onSuccess: async (_, { decision }) => {
      setConflict(null)
      message.success(REQUEST_DONE[decision])
      setReasonState(null)
      setDetailsOpen(false)
      await refresh()
    },
    onError: (error) => {
      const errorMessage = getApiErrorMessage(error)
      if (error.response?.status === 409 && error.response?.data?.code === 'company_update_base_conflict') {
        setConflict({ versionKey, message: errorMessage })
      }
      message.error(errorMessage)
    },
  })
  const startReviewMutation = useMutation({
    mutationFn: () => startAdminCompanyUpdateReview(updateRequest.public_id, revisionGuard()),
    onSuccess: async () => {
      message.success('Đã nhận thẩm định đúng revision hiện hành.')
      await refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  })
  const taxLookupMutation = useMutation({
    mutationFn: () => refreshAdminCompanyUpdateTaxLookup(updateRequest.public_id),
    onSuccess: async () => {
      message.success('Đã tạo yêu cầu tra cứu lại mã số thuế.')
      await refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  })

  async function openDocument(document) {
    if (document.source_url) {
      window.open(document.source_url, '_blank', 'noopener,noreferrer')
      return
    }
    try {
      const blob = await getAdminCompanyUpdateDocumentContent(updateRequest.public_id, document.public_id)
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      message.error(getApiErrorMessage(error, 'Không thể mở giấy tờ.'))
    }
  }

  if (!requestPublicId) return null
  if (query.isLoading) return <Panel title="Yêu cầu sửa thông tin công ty"><SkeletonText lines={2} /></Panel>
  if (query.isError) {
    return <Alert tone="danger" title={`Không tải được yêu cầu sửa công ty · ${getApiErrorMessage(query.error)}`} />
  }
  if (!updateRequest) return null
  if (
    (companyPublicId && updateRequest.company?.public_id !== companyPublicId)
    || (requesterPublicId && updateRequest.requested_by_public_id !== requesterPublicId)
  ) {
    return (
      <Alert
        tone="danger"
        title="Yêu cầu cập nhật không khớp tài khoản đang mở · quay lại hàng đợi và mở đúng yêu cầu để tránh xử lý nhầm hồ sơ"
      />
    )
  }
  if (CLOSED_STATUSES.includes(updateRequest.status)) {
    return (
      <Alert
        tone="info"
        title={`Yêu cầu cập nhật đã được xử lý · Trạng thái hiện tại: ${updateRequest.status_label || updateRequest.status}.`}
      />
    )
  }

  const isInReview = updateRequest.status === 'in_review'
  const currentDocuments = (updateRequest.documents || []).filter((document) => document.is_current)
  const reviewDocument = (document, decision) => {
    if (decision === 'approved') {
      documentMutation.mutate({ document, decision })
      return
    }
    const action = decision === 'rejected' ? 'Từ chối' : 'Yêu cầu bổ sung'
    setReasonState({ kind: 'document', document, decision, title: `${action} ${document.doc_type_label}`, submitLabel: action })
  }
  const askRequestReason = (decision, title) => setReasonState({
    kind: 'request',
    decision,
    title,
    submitLabel: decision === 'rejected' ? 'Từ chối' : 'Yêu cầu chỉnh sửa',
  })

  return (
    <>
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <ArrowLeftRightIcon aria-hidden className="size-5 shrink-0 text-brand-strong" />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-sm font-semibold text-fg">Yêu cầu sửa thông tin công ty</h2>
            <p className="m-0 text-xs text-fg-muted">
              {`${Object.keys(updateRequest.changes || {}).length} mục thay đổi · gửi bởi ${updateRequest.requested_by_email}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Badge tone={statusTone(updateRequest.status)}>{updateRequest.status_label || updateRequest.status}</Badge>
            <Badge>{`Lần gửi ${updateRequest.revision}`}</Badge>
            {updateRequest.is_sensitive && <Badge tone="warning">Có thay đổi pháp lý</Badge>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<EyeIcon aria-hidden />} onClick={() => setDetailsOpen(true)}>Xem chi tiết và đối chiếu</Button>
            {['pending', 'submitted'].includes(updateRequest.status) && (
              <Button size="sm" variant="primary" loading={startReviewMutation.isPending} onClick={() => startReviewMutation.mutate()}>
                Nhận thẩm định
              </Button>
            )}
          </div>
        </div>
      </Panel>
      <CompanyUpdateComparisonDialog
        open={detailsOpen}
        updateRequest={updateRequest}
        canReview={isInReview}
        canApply={canApplyRequest(updateRequest, currentDocuments)}
        requestConflict={requestConflict}
        documentLoading={documentMutation.isPending}
        requestLoading={requestMutation.isPending}
        taxLookupLoading={taxLookupMutation.isPending}
        onClose={() => setDetailsOpen(false)}
        onOpenDocument={openDocument}
        onReviewDocument={reviewDocument}
        onRejectRequest={() => askRequestReason('rejected', 'Từ chối yêu cầu sửa công ty')}
        onRequestChanges={() => askRequestReason('changes_requested', 'Yêu cầu chỉnh sửa và nộp lại')}
        onApproveRequest={() => requestMutation.mutate({ decision: 'approved' })}
        onRefreshTaxLookup={() => taxLookupMutation.mutate()}
      />
      <ReviewReasonDialog
        state={reasonState}
        presets={(reasonState?.kind === 'document' ? DOCUMENT_REVIEW_REASONS : COMPANY_UPDATE_REASONS)[reasonState?.decision]}
        loading={documentMutation.isPending || requestMutation.isPending}
        onCancel={() => setReasonState(null)}
        onSubmit={(reason) => (
          reasonState.kind === 'document'
            ? documentMutation.mutate({ document: reasonState.document, decision: reasonState.decision, reason })
            : requestMutation.mutate({ decision: reasonState.decision, note: reason })
        )}
      />
    </>
  )
}
