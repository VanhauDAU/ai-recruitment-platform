import { Alert } from '@/shared/ui/core'

/** Một dòng tình trạng hồ sơ phía trên các nút quyết định. */
export default function DecisionStatusNote({ verificationCase, isResubmissionLocked }) {
  const { status, revision } = verificationCase
  if (status === 'in_review') {
    return <p className="m-0 text-[13px] text-fg-muted">Duyệt từng giấy tờ, rồi ra một quyết định chung cho hồ sơ.</p>
  }
  if (status === 'approved') return <Alert tone="success" title="Hồ sơ đang có hiệu lực" />
  if (['revoked', 'expired'].includes(status)) {
    return <Alert tone="warning" title="Xác thực không còn hiệu lực · NTD phải nộp lại để được duyệt lại" />
  }
  if (['changes_requested', 'rejected'].includes(status)) {
    return (
      <Alert
        tone="warning"
        title={isResubmissionLocked
          ? 'Đã khóa nộp lại do đạt giới hạn từ chối · NTD vẫn xem lý do và gửi khiếu nại'
          : 'Đang chờ nhà tuyển dụng nộp lại'}
      />
    )
  }
  if (status === 'pending' && revision > 1) {
    return <Alert tone="info" title={`NTD đã nộp lại lần ${revision} · nhận xử lý để ra quyết định`} />
  }
  return <p className="m-0 text-[13px] text-fg-muted">Nhận xử lý hồ sơ trước khi ra quyết định cuối.</p>
}
