import { DownloadIcon, RotateCwIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button, Tooltip } from '@/shared/ui/core'
import useApplicationCvDownload from '../model/use-application-cv-download'

function safeFilename(name) {
  return `CV - ${(name || 'ung-vien').replace(/[\\/:*?"<>|]+/g, ' ').trim()}.pdf`
}

export default function DownloadApplicationCvButton({ publicId, candidateName, sourceFile = false }) {
  const { download, working, failed } = useApplicationCvDownload(publicId, safeFilename(candidateName), { sourceFile })
  return (
    <Tooltip content={m.employer_workspace_download_tooltip()}>
      <Button
        size="sm"
        icon={failed ? <RotateCwIcon aria-hidden /> : <DownloadIcon aria-hidden />}
        loading={working}
        disabled={!publicId}
        onClick={download}
      >
        {working
          ? (sourceFile ? m.employer_workspace_download_downloading() : m.employer_workspace_download_generating())
          : failed ? m.employer_workspace_retry() : m.employer_workspace_download_pdf()}
      </Button>
    </Tooltip>
  )
}
