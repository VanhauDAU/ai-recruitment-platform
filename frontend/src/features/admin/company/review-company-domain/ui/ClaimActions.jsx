import { BanIcon, CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import { Button } from '@/shared/ui/core'
import { isManualPending } from '../model/domain-review-options'

/** Xem đầy đủ, và các quyết định hợp lệ với trạng thái hiện tại của yêu cầu. */
export default function ClaimActions({ claim, onReview, onOpenDetail }) {
  return (
    <div className="flex flex-wrap justify-end gap-1">
      <Button size="sm" variant="ghost" icon={<EyeIcon aria-hidden />} onClick={() => onOpenDetail(claim.public_id)}>Xem đầy đủ</Button>
      {isManualPending(claim) && (
        <>
          <Button size="sm" variant="primary" icon={<CheckIcon aria-hidden />} onClick={() => onReview(claim, 'approve_manual')}>Duyệt thủ công</Button>
          <Button size="sm" danger icon={<XIcon aria-hidden />} onClick={() => onReview(claim, 'reject_manual')}>Từ chối</Button>
        </>
      )}
      {claim.status === 'verified' && (
        <Button size="sm" danger icon={<BanIcon aria-hidden />} onClick={() => onReview(claim, 'revoke')}>Thu hồi</Button>
      )}
    </div>
  )
}
