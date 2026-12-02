import { useMutation } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { downloadCampaignReport } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { message } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/core'

const FORMATS = [
  { type: 'xlsx', label: 'Excel', icon: <FileSpreadsheet aria-hidden /> },
  { type: 'pdf', label: 'PDF', icon: <FileText aria-hidden /> },
]

/** Tải báo cáo chiến dịch (chỉ số liệu tổng hợp) qua API có xác thực rồi lưu bằng blob. */
export default function CampaignReportExport({ campaign }) {
  const mutation = useMutation({
    mutationFn: (type) => downloadCampaignReport(campaign.public_id, type),
    onSuccess: (blob, type) => triggerBlobDownload(blob, `bao-cao-${campaign.public_id}.${type}`),
    onError: (_, type) => message.error(type === 'pdf' ? m.employer_campaign_export_pdf_error() : m.employer_campaign_export_error()),
  })

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={m.employer_campaign_export_aria()}>
      {FORMATS.map(({ type, label, icon }) => (
        <Button
          key={type}
          size="sm"
          icon={icon}
          loading={mutation.isPending && mutation.variables === type}
          disabled={mutation.isPending && mutation.variables !== type}
          onClick={() => mutation.mutate(type)}
        >
          {m.employer_campaign_export_download({ format: label })}
        </Button>
      ))}
    </div>
  )
}
