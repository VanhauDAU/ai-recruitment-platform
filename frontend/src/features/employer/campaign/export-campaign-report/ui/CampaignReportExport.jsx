import { useMutation } from '@tanstack/react-query'
import { ChevronDown, FileSpreadsheet, FileText } from 'lucide-react'
import { downloadCampaignReport } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toast } from '@/shared/lib/toast'
import { Menu } from '@/shared/ui/core'
import ExportButton from '@/shared/ui/data-table/ExportButton'

/** Nút "Xuất báo cáo" trên đầu trang chiến dịch: chọn Excel/PDF (chỉ số liệu tổng hợp), tải qua API có xác thực. */
export default function CampaignReportExport({ campaign }) {
  const mutation = useMutation({
    mutationFn: (type) => downloadCampaignReport(campaign.public_id, type),
    onSuccess: (blob, type) => triggerBlobDownload(blob, `bao-cao-${campaign.public_id}.${type}`),
    onError: (_, type) => toast.error(type === 'pdf' ? m.employer_campaign_export_pdf_error() : m.employer_campaign_export_error()),
  })
  const item = (type, icon, label, description) => ({ key: type, icon, label, description, onSelect: () => mutation.mutate(type) })

  return (
    <Menu
      width={260}
      trigger={(
        <ExportButton
          tone="excel"
          aria-label={m.employer_campaign_export_button()}
          iconRight={<ChevronDown aria-hidden />}
          loading={mutation.isPending}
        >
          {mutation.isPending ? m.employer_campaign_export_pending() : m.employer_campaign_export_button()}
        </ExportButton>
      )}
      items={[
        item('xlsx', <FileSpreadsheet aria-hidden />, 'Excel (.xlsx)', m.employer_campaign_export_xlsx_hint()),
        item('pdf', <FileText aria-hidden />, 'PDF', m.employer_campaign_export_pdf_hint()),
      ]}
    />
  )
}
