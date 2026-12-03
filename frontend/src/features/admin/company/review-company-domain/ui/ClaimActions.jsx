import { BanIcon, CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import { IconButton } from '@/shared/ui/core'
import { isManualPending } from '../model/domain-review-options'

/** Xem đầy đủ và các quyết định hợp lệ với trạng thái hiện tại, dạng nút icon cho bảng gọn. */
export default function ClaimActions({ claim, onReview, onOpenDetail }) {
  return (
    <div className="flex justify-end gap-1">
      <IconButton size="sm" label="Xem đầy đủ" onClick={() => onOpenDetail(claim.public_id)}>
        <EyeIcon aria-hidden />
      </IconButton>
      {isManualPending(claim) && (
        <>
          <IconButton size="sm" variant="secondary" label="Duyệt thủ công" onClick={() => onReview(claim, 'approve_manual')}>
            <CheckIcon aria-hidden />
          </IconButton>
          <IconButton size="sm" variant="secondary" danger label="Từ chối" onClick={() => onReview(claim, 'reject_manual')}>
            <XIcon aria-hidden />
          </IconButton>
        </>
      )}
      {claim.status === 'verified' && (
        <IconButton size="sm" variant="secondary" danger label="Thu hồi" onClick={() => onReview(claim, 'revoke')}>
          <BanIcon aria-hidden />
        </IconButton>
      )}
    </div>
  )
}
