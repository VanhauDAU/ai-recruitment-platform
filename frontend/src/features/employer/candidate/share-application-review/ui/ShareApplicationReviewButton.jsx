import { Share2Icon } from 'lucide-react'
import { Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Button } from '@/shared/ui/core'
import { InviteReviewDialog } from './lazy-dialogs'

/** Nút "Mời đánh giá" trên thanh công cụ CV; hộp thoại chỉ tải khi mở. */
export default function ShareApplicationReviewButton({ publicId, candidateName, jobTitle }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" icon={<Share2Icon aria-hidden />} disabled={!publicId} onClick={() => setOpen(true)}>
        {m.employer_workspace_share_invite()}
      </Button>
      <Suspense fallback={null}>
        {open && <InviteReviewDialog publicId={publicId} candidateName={candidateName} jobTitle={jobTitle} onClose={() => setOpen(false)} />}
      </Suspense>
    </>
  )
}
