import { CampaignChannelsList, ChannelReport } from '@/features/employer/campaign/manage-campaign-channels'

/** Tab "Kênh & nguồn": danh sách kênh (bấm mở chi tiết) và bảng so sánh hiệu quả các nguồn. */
export default function CampaignChannelsPanel({ campaign }) {
  return (
    <div className="flex flex-col gap-4">
      <CampaignChannelsList campaign={campaign} />
      <ChannelReport campaignId={campaign.public_id} />
    </div>
  )
}
