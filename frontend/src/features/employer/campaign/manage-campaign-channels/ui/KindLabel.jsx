import { CircleAlert, CircleCheck } from 'lucide-react'
import { ChannelIcon } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'

/** Nhãn một loại kênh trong ô chọn: biểu tượng, tên và dòng phụ (trạng thái kết nối / gợi ý). */
export function KindTitle({ kind, label }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <ChannelIcon kind={kind} size="sm" />
      <span className="truncate font-medium text-fg">{label}</span>
    </span>
  )
}

export function KindHint({ item }) {
  if (!item.network) return item.hint || null
  return item.account ? (
    <span className="inline-flex items-center gap-1 text-success">
      <CircleCheck aria-hidden className="size-3.5" />
      {m.employer_campaign_add_channel_connected({ account: item.account.account_name })}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-warning">
      <CircleAlert aria-hidden className="size-3.5" />
      {m.employer_campaign_add_channel_not_connected()}
    </span>
  )
}
