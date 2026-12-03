import { FileSearchIcon } from 'lucide-react'
import { verificationStatusTone } from '@/entities/company/admin-employer-verification'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Badge, Button, DescriptionList, Dialog } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FIELD_LABELS } from '../model/company-update-fields'
import ComparisonValue from './CompanyUpdateComparisonValue'
import TaxLookupEvidenceCard from './TaxLookupEvidenceCard'

function ProofDocument({ document, canReview, documentLoading, onOpenDocument, onReviewDocument }) {
  const { status } = document
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-line py-3 last:border-b-0">
      <FileSearchIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-semibold text-fg">{document.doc_type_label}</p>
        <p className="m-0 text-xs break-all text-fg-muted">{`${document.file_name} · v${document.version}`}</p>
        {document.review_note && (
          <p className="m-0 mt-1 text-xs text-warning"><strong>Lý do:</strong> {document.review_note}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Badge tone={verificationStatusTone(status)}>{document.status_label}</Badge>
        <Button size="sm" variant="ghost" onClick={() => onOpenDocument(document)}>Mở</Button>
        {canReview && (
          <>
            <Button size="sm" variant="ghost" disabled={status === 'approved'} loading={documentLoading} onClick={() => onReviewDocument(document, 'approved')}>
              {status === 'approved' ? 'Đã duyệt' : 'Duyệt'}
            </Button>
            <Button size="sm" variant="ghost" disabled={status === 'changes_requested'} onClick={() => onReviewDocument(document, 'changes_requested')}>
              {status === 'changes_requested' ? 'Đã yêu cầu bổ sung' : 'Bổ sung'}
            </Button>
            <Button size="sm" variant="ghost" danger disabled={status === 'rejected'} onClick={() => onReviewDocument(document, 'rejected')}>
              {status === 'rejected' ? 'Đã từ chối' : 'Từ chối'}
            </Button>
          </>
        )}
      </div>
    </li>
  )
}

/** Đối chiếu từng trường cũ–mới của yêu cầu sửa công ty, giấy tờ chứng minh và quyết định. */
export default function CompanyUpdateComparisonDialog({
  open,
  updateRequest,
  canReview,
  canApply,
  requestConflict,
  documentLoading,
  requestLoading,
  taxLookupLoading,
  onClose,
  onOpenDocument,
  onReviewDocument,
  onRejectRequest,
  onRequestChanges,
  onApproveRequest,
  onRefreshTaxLookup,
}) {
  if (!updateRequest) return null
  const changes = Object.entries(updateRequest.changes || {}).map(([field, proposed]) => ({ field, proposed }))
  const currentDocuments = (updateRequest.documents || []).filter((document) => document.is_current)
  const documentsRequiringAction = currentDocuments.filter(({ status }) => ['changes_requested', 'rejected'].includes(status))
  const columns = [
    { key: 'field', title: 'Thông tin', card: 'title', width: 180, render: (row) => <strong>{FIELD_LABELS[row.field] || row.field}</strong> },
    { key: 'current', title: 'Hiện tại', render: (row) => <ComparisonValue field={row.field} value={updateRequest.current_values?.[row.field]} request={updateRequest} /> },
    { key: 'proposed', title: 'Đề xuất mới', render: (row) => <ComparisonValue field={row.field} value={row.proposed} request={updateRequest} proposed /> },
  ]

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title="Đối chiếu yêu cầu sửa thông tin công ty"
      footer={(
        <>
          <Button onClick={onClose}>Đóng</Button>
          {canReview && (
            <>
              <Button onClick={onRequestChanges}>Yêu cầu chỉnh sửa</Button>
              <Button danger onClick={onRejectRequest}>Từ chối yêu cầu</Button>
              <Button
                variant="primary"
                disabled={!canApply || Boolean(requestConflict)}
                title={requestConflict
                  ? 'Dữ liệu nền đã thay đổi. Vui lòng tải lại trước khi duyệt.'
                  : canApply ? undefined : 'Duyệt đủ giấy tờ chứng minh trước khi áp dụng.'}
                loading={requestLoading && !requestConflict}
                onClick={onApproveRequest}
              >
                Duyệt và áp dụng
              </Button>
            </>
          )}
        </>
      )}
    >
      <div className="grid gap-4">
        {requestConflict && <Alert tone="danger" title={`Không thể duyệt và áp dụng · ${requestConflict}`} />}

        <DescriptionList
          columns={3}
          items={[
            { key: 'company', label: 'Công ty', value: updateRequest.company?.name || 'Chưa có' },
            { key: 'requester', label: 'Người gửi', value: updateRequest.requested_by_email },
            { key: 'updated', label: 'Cập nhật lúc', value: formatDateTime(updateRequest.updated_at, { fallback: 'Chưa có' }) },
            {
              key: 'status',
              label: 'Trạng thái',
              value: <Badge tone={verificationStatusTone(updateRequest.status)}>{updateRequest.status_label || updateRequest.status}</Badge>,
            },
            { key: 'revision', label: 'Phiên yêu cầu', value: `Lần gửi ${updateRequest.revision}` },
            { key: 'count', label: 'Số thay đổi', value: `${changes.length} mục` },
          ]}
        />

        {updateRequest.is_sensitive && (
          <>
            <Alert
              tone="warning"
              title={`Thay đổi thông tin pháp lý cần đối chiếu giấy tờ · ${updateRequest.reason || 'Không có lý do'} · ${updateRequest.proof_type_label || 'Chưa chọn loại giấy tờ'}`}
            />
            <TaxLookupEvidenceCard
              evidence={updateRequest.tax_lookup_evidence}
              canRefresh={canReview}
              refreshing={taxLookupLoading}
              onRefresh={onRefreshTaxLookup}
            />
          </>
        )}

        <section className="grid gap-2" aria-label="So sánh thông tin">
          <h3 className="m-0 text-sm font-semibold text-fg">{`So sánh thông tin · ${changes.length} mục thay đổi`}</h3>
          <DataTable columns={columns} rows={changes} rowKey="field" caption="So sánh thông tin công ty" />
        </section>

        {currentDocuments.length > 0 && (
          <section className="grid gap-2" aria-label="Giấy tờ chứng minh">
            <h3 className="m-0 text-sm font-semibold text-fg">Giấy tờ chứng minh</h3>
            {documentsRequiringAction.length > 0 && (
              <Alert
                tone="warning"
                title={`${documentsRequiringAction.length} giấy tờ đang chờ nhà tuyển dụng bổ sung · lý do bên dưới hiển thị trên trang thông tin công ty của NTD`}
              />
            )}
            <ul className="m-0 list-none p-0">
              {currentDocuments.map((document) => (
                <ProofDocument
                  key={document.public_id || document.id}
                  document={document}
                  canReview={canReview}
                  documentLoading={documentLoading}
                  onOpenDocument={onOpenDocument}
                  onReviewDocument={onReviewDocument}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </Dialog>
  )
}
