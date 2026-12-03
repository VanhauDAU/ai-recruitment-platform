import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminCompanyKeys } from '@/entities/company/admin-company'
import {
  adminEmployerVerificationKeys,
  DOCUMENT_REVIEW_REASONS,
  getAdminEmployerVerification,
  refreshAdminEmployerTaxLookup,
  reviewAdminEmployerDocument,
  startAdminEmployerVerificationReview,
} from '@/entities/company/admin-employer-verification'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { message } from '@/shared/lib/toast'
import { EmptyState, QueryState, SkeletonBlock } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import CompanyUpdateReviewPanel from './CompanyUpdateReviewPanel'
import DocumentPreviewPanel from './DocumentPreviewPanel'
import ReviewReasonDialog from './ReviewReasonDialog'
import TaxLookupEvidenceCard from './TaxLookupEvidenceCard'
import VerificationCaseHeader from './VerificationCaseHeader'
import VerificationDocumentBoard from './VerificationDocumentBoard'
import VerificationFinalDecisionPanel from './VerificationFinalDecisionPanel'
import VerificationHistory from './VerificationHistory'
import VerificationJourney from './VerificationJourney'

const DOCUMENT_DECISIONS = {
  changes_requested: { title: 'Yêu cầu bổ sung giấy tờ', submitLabel: 'Yêu cầu bổ sung' },
  rejected: { title: 'Từ chối giấy tờ', submitLabel: 'Từ chối giấy tờ' },
}

/**
 * Màn duyệt xác thực NTD trong chi tiết tài khoản: giấy tờ (bảng trạng thái + bản xem trước) ở
 * trên, quyết định cuối ở cột phải, đối chiếu thuế và lịch sử bên dưới. Yêu cầu sửa công ty
 * (nếu mở từ hàng chờ) hiện ngay dưới đầu hồ sơ.
 */
export default function EmployerVerificationReview({
  casePublicId,
  companyPublicId,
  companyUpdateRequestPublicId,
  companyUpdateRequesterPublicId,
}) {
  const queryClient = useQueryClient()
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [documentDecision, setDocumentDecision] = useState(null)
  const query = useQuery({
    queryKey: adminEmployerVerificationKeys.detail(casePublicId),
    queryFn: ({ signal }) => getAdminEmployerVerification(casePublicId, { signal }),
    enabled: Boolean(casePublicId),
  })

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: adminEmployerVerificationKeys.detail(casePublicId), exact: true }),
    queryClient.invalidateQueries({ queryKey: adminCompanyKeys.summary, exact: true }),
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === adminEmployerVerificationKeys.all[0] && queryKey[1] === 'list',
    }),
  ])
  const startMutation = useMutation({
    mutationFn: () => startAdminEmployerVerificationReview(casePublicId),
    onSuccess: async () => {
      message.success('Đã nhận xử lý hồ sơ.')
      await refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  })
  const taxLookupMutation = useMutation({
    mutationFn: () => refreshAdminEmployerTaxLookup(casePublicId),
    onSuccess: async () => {
      message.success('Đã tạo yêu cầu tra cứu lại mã số thuế.')
      await refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  })
  const documentMutation = useMutation({
    mutationFn: ({ documentId, payload }) => reviewAdminEmployerDocument(casePublicId, documentId, payload),
    onSuccess: async (_, { payload }) => {
      message.success(payload.decision === 'approved' ? 'Đã duyệt giấy tờ.' : 'Đã ghi nhận quyết định giấy tờ.')
      await refresh()
    },
  })
  const reviewDocument = async (document, decision, reason = '') => {
    try {
      await documentMutation.mutateAsync({
        documentId: document.public_id,
        payload: { decision, reason, lock_version: query.data.lock_version },
      })
      return true
    } catch (error) {
      if (error?.response?.status === 409) {
        message.warning('Hồ sơ vừa thay đổi. Dữ liệu đã được tải lại, hãy kiểm tra rồi thao tác lại.')
        await refresh()
      } else {
        message.error(getApiErrorMessage(error))
      }
      return false
    }
  }

  const companyUpdatePanel = (props) => (
    <CompanyUpdateReviewPanel
      companyPublicId={companyPublicId}
      requestPublicId={companyUpdateRequestPublicId}
      requesterPublicId={companyUpdateRequesterPublicId}
      {...props}
    />
  )

  if (!casePublicId) {
    return (
      <div className="grid min-w-0 gap-4">
        <EmptyState compact title="Tài khoản này chưa có hồ sơ xác thực" />
        {companyUpdatePanel()}
      </div>
    )
  }

  return (
    <QueryState query={query} skeleton={<SkeletonBlock rows={12} />} errorTitle="Không thể tải hồ sơ xác thực">
      {(verificationCase) => {
        const currentDocuments = (verificationCase.documents || []).filter((item) => item.is_current)
        const selectedDocument = currentDocuments.find((item) => item.public_id === selectedDocumentId) || currentDocuments[0]
        const canReviewDocuments = verificationCase.status === 'in_review'
        return (
          <div className="grid min-w-0 gap-4">
            <VerificationCaseHeader
              verificationCase={verificationCase}
              pendingDocumentCount={currentDocuments.filter((document) => document.status === 'pending').length}
              starting={startMutation.isPending}
              onStart={() => startMutation.mutate()}
            />
            {companyUpdatePanel({
              companyPublicId: verificationCase.company?.public_id || companyPublicId,
              onChanged: refresh,
            })}

            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
              <Panel
                className="min-w-0 lg:col-start-2 lg:row-start-1"
                title={`1. Xử lý giấy tờ (${currentDocuments.length})`}
                description={canReviewDocuments && 'Bấm Duyệt trên giấy tờ đạt, hoặc dùng menu để yêu cầu bổ sung'}
              >
                <VerificationDocumentBoard
                  documents={currentDocuments}
                  selectedDocumentId={selectedDocument?.public_id}
                  canReview={canReviewDocuments}
                  savingDocumentId={documentMutation.isPending ? documentMutation.variables?.documentId : ''}
                  onSelect={setSelectedDocumentId}
                  onDecision={(document, decision) => {
                    if (decision === 'approved') reviewDocument(document, decision)
                    else {
                      setDocumentDecision({
                        ...DOCUMENT_DECISIONS[decision],
                        document,
                        decision,
                        target: document.doc_type_label,
                      })
                    }
                  }}
                />
              </Panel>
              <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                <DocumentPreviewPanel verificationCase={verificationCase} document={selectedDocument} />
              </div>
              <aside className="grid min-w-0 content-start gap-4 lg:col-start-2 lg:row-start-2" aria-label="Điều kiện và quyết định hồ sơ">
                <VerificationFinalDecisionPanel
                  verificationCase={verificationCase}
                  taxEvidence={verificationCase.tax_lookup_evidence}
                  onChanged={refresh}
                />
                <VerificationJourney checks={verificationCase.checks} />
              </aside>
            </div>

            <TaxLookupEvidenceCard
              evidence={verificationCase.tax_lookup_evidence}
              recruiterCompanyRole={verificationCase.recruiter?.company_role}
              canRefresh
              refreshing={taxLookupMutation.isPending}
              onRefresh={() => taxLookupMutation.mutate()}
            />
            <VerificationHistory events={verificationCase.events} documents={verificationCase.documents} />

            <ReviewReasonDialog
              state={documentDecision}
              presets={DOCUMENT_REVIEW_REASONS[documentDecision?.decision]}
              loading={documentMutation.isPending}
              onCancel={() => setDocumentDecision(null)}
              onSubmit={async (reason) => {
                if (await reviewDocument(documentDecision.document, documentDecision.decision, reason)) setDocumentDecision(null)
              }}
            />
          </div>
        )
      }}
    </QueryState>
  )
}
