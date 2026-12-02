import { CopyIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { IconButton } from '@/shared/ui/core'

/** Một giá trị bản ghi DNS cần chép (tên hoặc nội dung TXT) kèm nút sao chép. */
export default function DomainClaimDnsValue({ label, value, onCopy }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold text-fg-subtle">{label}</p>
      <div className="flex min-w-0 items-start gap-2 rounded-lg border border-line bg-surface p-2.5">
        <code className="min-w-0 flex-1 break-all text-xs leading-5 text-fg">{value}</code>
        <IconButton size="sm" label={m.employer_account_domain_copy_aria({ label: label.toLowerCase() })} onClick={() => onCopy(value, label.toLowerCase())}>
          <CopyIcon aria-hidden />
        </IconButton>
      </div>
    </div>
  )
}
