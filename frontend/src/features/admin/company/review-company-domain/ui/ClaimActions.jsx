import { BanIcon, CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import RowActions from '@/shared/ui/data-table/RowActions'
import { isManualPending } from '../model/domain-review-options'

/** Quyết định hợp lệ với trạng thái hiện tại hiện trên dòng; "Xem đầy đủ" vào menu ⋯ khi đã đủ hai nút. */
export default function ClaimActions({ claim, onReview, onOpenDetail }) {
  const manual = isManualPending(claim)
  return (
    <RowActions
      items={[
        manual && { key: 'approve', iconOnly: true, variant: 'secondary', label: 'Duyệt thủ công', icon: <CheckIcon aria-hidden />, onSelect: () => onReview(claim, 'approve_manual') },
        manual && { key: 'reject', iconOnly: true, variant: 'secondary', danger: true, label: 'Từ chối', icon: <XIcon aria-hidden />, onSelect: () => onReview(claim, 'reject_manual') },
        claim.status === 'verified' && { key: 'revoke', iconOnly: true, variant: 'secondary', danger: true, label: 'Thu hồi', icon: <BanIcon aria-hidden />, onSelect: () => onReview(claim, 'revoke') },
        { key: 'view', iconOnly: true, label: 'Xem đầy đủ', icon: <EyeIcon aria-hidden />, onSelect: () => onOpenDetail(claim.public_id) },
      ]}
    />
  )
}
