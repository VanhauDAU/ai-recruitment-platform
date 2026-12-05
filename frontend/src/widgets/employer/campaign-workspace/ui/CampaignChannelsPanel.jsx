import { CampaignChannelsList, ChannelReport } from '@/features/employer/campaign/manage-campaign-channels'

export default function CampaignChannelsPanel({ campaign }) {
  return (
    <div className="flex flex-col gap-4">
      <CampaignChannelsList campaign={campaign} />
      <ChannelReport campaignId={campaign.public_id} />
    </div>
  )
}
