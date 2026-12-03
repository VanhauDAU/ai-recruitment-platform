import { ExternalLinkIcon } from 'lucide-react'
import { Button, LinkButton, Tooltip } from '@/shared/ui/core'

const LABEL = 'Xem trang công khai'
const OFF_REASON = 'Tin chưa hiển thị công khai nên chưa có trang cho ứng viên'

export default function AdminJobPublicLink({ job }) {
  if (!job.is_publicly_visible || !job.slug) {
    return (
      <Tooltip content={OFF_REASON}>
        <span tabIndex={0}>
          <Button size="sm" disabled icon={<ExternalLinkIcon aria-hidden />}>{LABEL}</Button>
        </span>
      </Tooltip>
    )
  }
  return (
    <LinkButton size="sm" href={`/viec-lam/${job.slug}`} aria-label={`${LABEL} (tab mới)`} icon={<ExternalLinkIcon aria-hidden />}>
      {LABEL}
    </LinkButton>
  )
}
